TITLE="Permission denied"
LEVEL="L1 · Permissions"
GOAL="File permissions: making a script runnable and locking a secrets file down to its owner, giving the least access that still works."
LESSON="chmod with numbers and +x, reading ls -l, least privilege."
HINTS=(
  "Start by looking, not changing. List the folder with each file's permissions:  ls -l"
  "Read the first column, like \"-rw-r--r--\". After the first character come three sets of three letters: owner, group, others. \"r\" = read, \"w\" = write (change), \"x\" = execute (run as a program)."
  "\"backup.sh\" has no \"x\" for its owner, so it can't run. \"secrets.conf\" gives \"rw\" to group and others too, so anyone can read and change it."
  "Use chmod. \"u+x\" adds \"x\" for the owner (u) only. For \"secrets.conf\" you want owner read and write, nobody else anything: that is mode \"600\" (6 = rw, 0 = nothing)."
  "The two fixes:  chmod u+x \"backup.sh\"   and   chmod 600 \"secrets.conf\"   Then confirm with  ./backup.sh  and  ls -l"
)
lab_setup() {
  printf '#!/bin/bash\necho "backup complete"\n' > "$DIR/backup.sh"; chmod 644 "$DIR/backup.sh"
  printf 'db_password=Sup3rS3cret!\napi_key=sq_live_example_only\n' > "$DIR/secrets.conf"; chmod 666 "$DIR/secrets.conf"
}
lab_mission() {
  echo "Two problems in this folder (\"~/sq-labs/permissions\"):"
  echo "  1. \"./backup.sh\" fails with \"Permission denied\". Make it runnable by you (the owner)."
  echo "  2. \"secrets.conf\" holds passwords but anyone on the system can read AND change it."
  echo "     Lock it down so only you (the owner) can read and write it, and nobody else can do anything."
}
lab_check() {
  if [ -x "$DIR/backup.sh" ] && [ "$("$DIR/backup.sh" 2>/dev/null)" = "backup complete" ]; then ok "backup.sh runs"; else bad "backup.sh still can't run (needs the execute bit)"; fi
  p=$(stat -c %a "$DIR/secrets.conf" 2>/dev/null)
  if [ "$p" = 600 ]; then ok "secrets.conf is 600 (owner only)"; else bad "secrets.conf is $p; it should be 600"; fi
  if grep -q Sup3rS3cret "$DIR/secrets.conf" 2>/dev/null; then ok "secrets.conf contents intact"; else bad "secrets.conf was changed or deleted"; fi
}
