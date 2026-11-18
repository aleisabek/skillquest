/* THE FIELD KIT: a quick reference you can open from anywhere except a running practice exam (closed book, as the real
   one is). Pure data, no React, so tests/feature-v3-web.js can check it: every port is a real number, nothing repeats,
   and no line trips the Offensive Security safety scan (tests/feature-offsec-safety.js BANNED list). That rule holds
   here too: the red-team section is the defender's view (ATT&CK tactics and how each is caught, OWASP risks and how
   each is prevented), never attack tooling.

   Scope: Security+ SY0-801 ports and protocols, the Linux and network commands a defender or admin runs, and read-only
   cloud audit commands for the Cloud Security path. */

export interface Port { port: string; proto: 'TCP' | 'UDP' | 'TCP/UDP'; name: string; note: string; secure?: boolean; insecure?: string }
export interface Cmd { cmd: string; does: string }
export interface Tactic { id: string; name: string; catch: string }
export interface Risk { name: string; prevent: string }

/** Ports, in number order. `insecure` names the plaintext protocol this one replaces; `secure` marks an encrypted one. */
export const PORTS: readonly Port[] = [
  { port: '20/21', proto: 'TCP', name: 'FTP', note: 'File transfer, plaintext (data/control)' },
  { port: '22', proto: 'TCP', name: 'SSH · SFTP · SCP', note: 'Encrypted shell and file transfer', secure: true, insecure: 'Telnet, FTP' },
  { port: '23', proto: 'TCP', name: 'Telnet', note: 'Plaintext remote shell: replace with SSH' },
  { port: '25', proto: 'TCP', name: 'SMTP', note: 'Mail relay between servers' },
  { port: '49', proto: 'TCP', name: 'TACACS+', note: 'Device admin AAA, encrypts the whole body' },
  { port: '53', proto: 'TCP/UDP', name: 'DNS', note: 'Name lookups (UDP); zone transfers (TCP)' },
  { port: '67/68', proto: 'UDP', name: 'DHCP', note: 'Address leases (server/client)' },
  { port: '69', proto: 'UDP', name: 'TFTP', note: 'Trivial file transfer, no authentication' },
  { port: '80', proto: 'TCP', name: 'HTTP', note: 'Web, plaintext' },
  { port: '88', proto: 'TCP/UDP', name: 'Kerberos', note: 'Ticket-based authentication (Active Directory)' },
  { port: '110', proto: 'TCP', name: 'POP3', note: 'Mail download, plaintext' },
  { port: '123', proto: 'UDP', name: 'NTP', note: 'Time sync: logs and Kerberos depend on it' },
  { port: '137-139', proto: 'TCP/UDP', name: 'NetBIOS', note: 'Legacy Windows naming and sessions' },
  { port: '143', proto: 'TCP', name: 'IMAP', note: 'Mailbox access, plaintext' },
  { port: '161/162', proto: 'UDP', name: 'SNMP', note: 'Device monitoring / traps: use SNMPv3' },
  { port: '389', proto: 'TCP/UDP', name: 'LDAP', note: 'Directory queries, plaintext' },
  { port: '443', proto: 'TCP', name: 'HTTPS', note: 'Web over TLS', secure: true, insecure: 'HTTP' },
  { port: '445', proto: 'TCP', name: 'SMB', note: 'Windows file sharing: never expose to the internet' },
  { port: '465', proto: 'TCP', name: 'SMTPS', note: 'Mail submission over implicit TLS', secure: true, insecure: 'SMTP' },
  { port: '500', proto: 'UDP', name: 'IKE (IPsec)', note: 'VPN key exchange' },
  { port: '514', proto: 'UDP', name: 'Syslog', note: 'Log forwarding, plaintext' },
  { port: '587', proto: 'TCP', name: 'SMTP submission', note: 'Client mail submission, STARTTLS', secure: true },
  { port: '636', proto: 'TCP', name: 'LDAPS', note: 'LDAP over TLS', secure: true, insecure: 'LDAP' },
  { port: '989/990', proto: 'TCP', name: 'FTPS', note: 'FTP over TLS', secure: true, insecure: 'FTP' },
  { port: '993', proto: 'TCP', name: 'IMAPS', note: 'IMAP over TLS', secure: true, insecure: 'IMAP' },
  { port: '995', proto: 'TCP', name: 'POP3S', note: 'POP3 over TLS', secure: true, insecure: 'POP3' },
  { port: '1433', proto: 'TCP', name: 'Microsoft SQL Server', note: 'Database: keep it off the internet' },
  { port: '1812/1813', proto: 'UDP', name: 'RADIUS', note: 'Network AAA (authentication / accounting)' },
  { port: '3306', proto: 'TCP', name: 'MySQL', note: 'Database: keep it off the internet' },
  { port: '3389', proto: 'TCP', name: 'RDP', note: 'Windows remote desktop: behind a VPN or gateway' },
  { port: '4500', proto: 'UDP', name: 'IPsec NAT-T', note: 'IPsec through NAT' },
  { port: '5060/5061', proto: 'TCP/UDP', name: 'SIP / SIP-TLS', note: 'VoIP call setup (5061 is TLS)' },
  { port: '6514', proto: 'TCP', name: 'Syslog over TLS', note: 'Encrypted log forwarding', secure: true, insecure: 'Syslog' },
];

/** Commands a defender or admin runs. Grouped; every one is read-only or a safe permission change. */
export const COMMANDS: readonly { group: string; items: readonly Cmd[] }[] = [
  { group: 'Linux: who and what', items: [
    { cmd: 'sudo -l', does: 'what this account may run as root' },
    { cmd: 'id; groups', does: 'this account and its groups' },
    { cmd: 'last -n 20', does: 'recent logins' },
    { cmd: 'ps aux --sort=-%cpu | head', does: 'busiest processes' },
    { cmd: 'find / -perm -4000 -type f 2>/dev/null', does: 'SUID binaries to review' },
    { cmd: 'chmod 640 file; chown root:adm file', does: 'owner rw, group r, others nothing' },
  ] },
  { group: 'Linux: logs', items: [
    { cmd: 'grep -ci "failed password" /var/log/auth.log', does: 'count failed SSH logins' },
    { cmd: 'journalctl -u ssh --since "1 hour ago"', does: 'one service, recent entries' },
    { cmd: 'tail -f /var/log/syslog', does: 'follow a log live' },
  ] },
  { group: 'Network: what is listening, and where', items: [
    { cmd: 'ss -tulpn', does: 'listening sockets and their processes' },
    { cmd: 'ip addr; ip route', does: 'addresses and the routing table' },
    { cmd: 'dig +short example.com MX', does: 'one DNS record type' },
    { cmd: 'curl -sI https://example.com', does: 'response headers only (HSTS, server)' },
    { cmd: 'openssl s_client -connect example.com:443 -servername example.com', does: 'the TLS certificate a server presents' },
    { cmd: 'sudo tcpdump -i eth0 -nn port 53', does: 'watch DNS traffic on one interface' },
  ] },
  { group: 'Cloud: read-only audit (AWS CLI)', items: [
    { cmd: 'aws sts get-caller-identity', does: 'which identity these credentials are' },
    { cmd: 'aws iam list-attached-user-policies --user-name NAME', does: 'policies attached to a user' },
    { cmd: 'aws iam get-account-password-policy', does: 'the account password rules' },
    { cmd: 'aws s3api get-public-access-block --bucket NAME', does: 'is public access blocked on a bucket' },
    { cmd: 'aws ec2 describe-security-groups --filters Name=ip-permission.cidr,Values=0.0.0.0/0', does: 'groups open to the whole internet' },
    { cmd: 'aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventName,AttributeValue=ConsoleLogin', does: 'recent console sign-ins' },
  ] },
  { group: 'Cloud: read-only audit (Azure CLI)', items: [
    { cmd: 'az account show', does: 'the signed-in subscription' },
    { cmd: 'az role assignment list --assignee NAME --all', does: 'every role a principal holds' },
    { cmd: 'az storage account list --query "[].{name:name, public:allowBlobPublicAccess}"', does: 'storage accounts that allow public blobs' },
  ] },
];

/** MITRE ATT&CK Enterprise tactics, in kill-chain order, each with what a defender watches for. */
export const TACTICS: readonly Tactic[] = [
  { id: 'TA0043', name: 'Reconnaissance', catch: 'Bursts of scans and lookups from one source in edge and DNS logs' },
  { id: 'TA0042', name: 'Resource Development', catch: 'Look-alike domains registered; threat-intel feeds' },
  { id: 'TA0001', name: 'Initial Access', catch: 'Phishing reports, first-seen logins, exposed-service alerts' },
  { id: 'TA0002', name: 'Execution', catch: 'Unusual parent → child processes (Office spawning a shell)' },
  { id: 'TA0003', name: 'Persistence', catch: 'New services, scheduled tasks, run keys, new accounts' },
  { id: 'TA0004', name: 'Privilege Escalation', catch: 'Group membership changes; sudo or admin use outside the norm' },
  { id: 'TA0005', name: 'Defense Evasion', catch: 'Logging stopped, security tools disabled, cleared logs' },
  { id: 'TA0006', name: 'Credential Access', catch: 'Many failed logins, then a success; access to credential stores' },
  { id: 'TA0007', name: 'Discovery', catch: 'Directory and share enumeration from a workstation' },
  { id: 'TA0008', name: 'Lateral Movement', catch: 'Admin logins between workstations (RDP, SMB) that never happen' },
  { id: 'TA0009', name: 'Collection', catch: 'Large reads from file shares; archives created in temp folders' },
  { id: 'TA0011', name: 'Command and Control', catch: 'Regular beacons to a rare domain; DNS with long random names' },
  { id: 'TA0010', name: 'Exfiltration', catch: 'Outbound volume spikes; uploads to new cloud storage' },
  { id: 'TA0040', name: 'Impact', catch: 'Mass file renames, backups deleted, services stopped' },
];

/** OWASP Top 10 risk classes (named, not ranked), each with its first line of prevention. */
export const RISKS: readonly Risk[] = [
  { name: 'Broken access control', prevent: 'Deny by default; check ownership on the server for every request' },
  { name: 'Security misconfiguration', prevent: 'Hardened baselines, no default accounts, errors without stack traces' },
  { name: 'Software supply chain failures', prevent: 'Pinned, scanned dependencies; signed builds; an SBOM' },
  { name: 'Cryptographic failures', prevent: 'TLS everywhere, strong algorithms, no secrets in code' },
  { name: 'Injection', prevent: 'Parameterized queries and output encoding; never build queries from input' },
  { name: 'Insecure design', prevent: 'Threat-model features before building them' },
  { name: 'Authentication failures', prevent: 'MFA, rate limits and lockout, no default or weak passwords' },
  { name: 'Software or data integrity failures', prevent: 'Verify signatures on updates and serialized data' },
  { name: 'Logging and alerting failures', prevent: 'Log security events centrally and alert on them' },
  { name: 'Mishandling of exceptional conditions', prevent: 'Fail closed; handle every error path on purpose' },
];

/** The keyboard, per context. Kept here so the Keys tab and the shortcut code (App.tsx onKey) are read side by side.
    `id` is the context App.tsx reports as active (keysContext), so the Keys tab can put that group first (V4 4.2).
    No key acts while focus is in a text box, except Esc inside a drill's answer box. A held key acts once. */
export type KeyContext = 'any' | 'today' | 'study' | 'labs' | 'console' | 'drill' | 'exam' | 'jobprep' | 'review' | 'guide';
export const KEYS: readonly { id: KeyContext; where: string; keys: readonly [string, string][] }[] = [
  { id: 'any', where: 'Anywhere', keys: [['T', 'next look'], ['?', 'this field kit (not during an exam)']] },
  { id: 'today', where: 'Today', keys: [['Enter', 'start what the main button says']] },
  { id: 'study', where: 'Study', keys: [['Space or Enter', 'flip a card'], ['1 / 2', 'again / got it'], ['1-9', 'pick an option'], ['Enter', 'answer, then next'], ['H', 'hint'], ['E', 'why, history and decay']] },
  { id: 'labs', where: 'Hands-on · Labs', keys: [['H', 'the next hint for the selected lab']] },
  { id: 'console', where: 'Hands-on · Terminal and SQL', keys: [['Enter', 'start what the main button says'], ['Enter (in the box)', 'run the command or query']] },
  { id: 'drill', where: 'Practice sets, tickets and PBQs', keys: [['1-9', 'pick an option'], ['Enter', 'run / check / next'], ['H', 'hint'], ['Esc', 'end the run (also from the answer box)']] },
  { id: 'exam', where: 'Practice exam', keys: [['1-9', 'pick'], ['Enter', 'next / submit'], ['N', 'next flagged'], ['B', 'next blank'], ['G', 'question grid'], ['Esc', 'end the exam (asks first)']] },
  { id: 'jobprep', where: 'Job prep', keys: [['Enter', 'start what the main button says (Goals or Practice)']] },
  { id: 'review', where: 'Review', keys: [['1-9', 'pick an option in a retry'], ['Enter', 'check, then next']] },
  { id: 'guide', where: 'Guide', keys: [['Enter or →', 'next page'], ['←', 'back']] },
];

/** case-insensitive filter over every field; an empty query keeps everything */
export function matches(q: string, ...fields: string[]): boolean {
  const s = q.trim().toLowerCase();
  return !s || fields.some(f => f.toLowerCase().includes(s));
}
