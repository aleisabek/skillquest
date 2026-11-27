TITLE="Script edited on Windows won't run"
LEVEL="L1 · Files & scripts"
GOAL="Why a script written on Windows can fail on Linux, and how to spot and fix the invisible difference."
LESSON="Windows (CRLF) vs Linux (LF) line endings, the 'bad interpreter ^M' error, fixing files with sed."
HINTS=(
  "Run it and read the error closely:  ./deploy.sh   Look at what it says about the first line."
  "The error shows \"^M\" (or \"\\r\"): a carriage return. Windows ends each line with two characters, \"\\r\\n\"; Linux expects only \"\\n\"."
  "Show the hidden characters:  cat -A \"deploy.sh\"   Lines ending in \"^M\$\" have Windows endings. Even the first line does, so Linux looks for a program called \"bash\\r\", which doesn't exist."
  "Remove the \"\\r\" at the end of every line and keep everything else. sed -i can do it in place; tr -d can write a cleaned copy (then make it executable again)."
  "Run:  sed -i 's/\\r\$//' \"deploy.sh\"   then  ./deploy.sh  should print \"deploy OK\". (Or: tr -d '\\r' < deploy.sh > tmp && mv tmp deploy.sh && chmod +x deploy.sh)"
)
lab_setup() {
  printf '#!/bin/bash\r\necho "deploy OK"\r\n' > "$DIR/deploy.sh"; chmod 755 "$DIR/deploy.sh"
}
lab_mission() {
  echo "A teammate wrote \"deploy.sh\" on Windows and copied it to the server."
  echo "It's executable, but \"./deploy.sh\" fails with a strange \"bad interpreter\" error."
  echo "Fix the file so \"./deploy.sh\" prints: deploy OK"
}
lab_check() {
  if grep -q $'\r' "$DIR/deploy.sh" 2>/dev/null; then bad "deploy.sh still has Windows line endings (\\r)"; else ok "no Windows line endings left"; fi
  if [ "$("$DIR/deploy.sh" 2>/dev/null)" = "deploy OK" ]; then ok "./deploy.sh prints deploy OK"; else bad "./deploy.sh doesn't print 'deploy OK' yet (is it still executable?)"; fi
}
