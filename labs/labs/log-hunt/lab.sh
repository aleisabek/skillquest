TITLE="Who keeps failing to log in?"
LEVEL="L2 · Log analysis"
GOAL="Reading a sign-in log to find where a password-guessing attack comes from, by counting failures per address."
LESSON="grep + awk/cut + sort | uniq -c | sort -nr: the classic pipeline for counting things in logs."
HINTS=(
  "Only the failed logins matter. Keep just those lines:  grep 'Failed password' \"auth.log\""
  "Each of those lines says \"... from 203.0.113.X port ...\". The IP address is the word right after \"from\"."
  "Pull out just the IP with awk:  grep 'Failed password' \"auth.log\" | awk '{for(i=1;i<=NF;i++) if(\$i==\"from\") print \$(i+1)}'"
  "Now count how many times each IP appears and rank them:  ... | sort | uniq -c | sort -nr | head -1   The top line is the IP with the most failures."
  "Put only that IP, nothing else, in \"answer.txt\":  echo 203.0.113.X > \"answer.txt\"   (with the real number), then  sq-lab check log-hunt"
)
lab_setup() {
  local users=(root admin deploy ubuntu test oracle) ips=() top
  for i in $(seq 1 7); do ips+=("203.0.113.$((RANDOM%200+20))"); done
  top=${ips[$((RANDOM%7))]}
  {
    for n in $(seq 1 400); do
      ip=${ips[$((RANDOM%7))]}; [ $((RANDOM%3)) = 0 ] && ip=$top
      u=${users[$((RANDOM%6))]}
      if [ $((RANDOM%5)) = 0 ]; then echo "Oct 25 0$((RANDOM%10)):$((RANDOM%50+10)):$((RANDOM%50+10)) web01 sshd[$((RANDOM+1000))]: Accepted publickey for deploy from 10.0.0.$((RANDOM%50+2)) port $((RANDOM+1024)) ssh2"
      else echo "Oct 25 0$((RANDOM%10)):$((RANDOM%50+10)):$((RANDOM%50+10)) web01 sshd[$((RANDOM+1000))]: Failed password for $u from $ip port $((RANDOM+1024)) ssh2"; fi
    done
  } > "$DIR/auth.log"
  grep 'Failed password' "$DIR/auth.log" | awk '{for(i=1;i<=NF;i++) if($i=="from") print $(i+1)}' | sort | uniq -c | sort -nr | head -1 | awk '{print $2}' > "$DIR/.answer"
}
lab_mission() {
  echo "\"auth.log\" is an SSH log from a server. Many logins are failing."
  echo "Find the IP address with the MOST failed password attempts,"
  echo "and write just that IP address into a file named \"answer.txt\" in this folder."
  echo "(The IPs are from 203.0.113.0/24, a range reserved for documentation and examples.)"
}
lab_check() {
  # the IP can be written any way ("203.0.113.7", "ip=203.0.113.7", or a uniq -c line like "42 203.0.113.7"), but only one IP
  want=$(cat "$DIR/.answer"); got=$(grep -oE '([0-9]{1,3}\.){3}[0-9]{1,3}' "$DIR/answer.txt" 2>/dev/null | sort -u)
  if [ -z "$got" ]; then bad "answer.txt is missing, empty, or has no IP address in it"
  elif [ "$(grep -c . <<<"$got")" -gt 1 ]; then bad "answer.txt names more than one IP; write just the one with the most failures"
  elif [ "$got" = "$want" ]; then ok "$got is the top source of failed logins"
  else bad "$got isn't the IP with the most failures; count them again"; fi
}
