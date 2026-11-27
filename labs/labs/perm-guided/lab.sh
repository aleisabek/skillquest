# Permissions pilot, step 2: guided. Same problem as the worked example (the file's own r), new names; hints fade.
TITLE="Config won't open (guided)"
LEVEL="Pilot 2 · guided"
LESSON="Checking the file and each folder on its path separately, and fixing with least privilege."
PILOT=1; CONTENT_VERSION=3; FAULT=file-r
source "$LABS_HOME/lib/perm-family.sh"
HINTS=(
  "Check each thing separately: who you are ( id ), the file itself ( ls -l ), and every folder on its path ( namei -l on the file, or ls -ld on each folder)."
  "To open a file you need \"x\" on every folder on its path, and \"r\" on the file. Look for the first place where one of those is missing for you."
  "Compare your user name with the owner shown. As the owner, only the first three letters of the mode (the owner's \"rwx\") apply to you. Which of \"r\", \"w\", \"x\" is missing there?"
  "The owner is missing \"r\" on the config file. The fix adds \"r\" for the owner only, and leaves the group's and others' letters exactly as they are."
  "Use the owner-only form of chmod:  chmod u+r  followed by the config file's path, in quotes. Then  cat  it to confirm it opens."
)
lab_setup() { pf_setup; }
lab_mission() { pf_mission; echo "Stuck? sq-lab hint $LAB  (hints are recorded in your report)."; }
lab_check() { pf_check; }
lab_explain() { pf_explain; }
