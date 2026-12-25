/* Everything the consoles print. Ports are listed top to bottom, in the same
   order the machines sit in the rack. Wording follows the landing page. */

export const SITE = "https://mahmudeg.github.io";
const BLOG = SITE + "/blog";
const post = (slug) => `${BLOG}/posts/${slug}/`;

export const esc = (s) => String(s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const link = (href, label) => {
  const out = /^https?:/.test(href) ? ' target="_blank" rel="noopener"' : "";
  return `<a href="${esc(href)}"${out}>${esc(label)}</a>`;
};

/* ---- building blocks ---- */
const entry = (href, title, meta, note) =>
  `<li class="entry">${meta ? `<span class="entry__meta">${esc(meta)}</span>` : ""}` +
  `<span class="entry__body">${link(href, title)}${note ? `<span class="entry__note">${esc(note)}</span>` : ""}</span></li>`;
const entries = (rows) => `<ul class="entries">${rows.map((r) => entry(...r)).join("")}</ul>`;
const props = (rows) => `<dl class="props">${rows.map(([k, v]) =>
  `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
const para = (s) => `<p>${esc(s)}</p>`;
const more = (...links) => `<p class="more">${links.map(([h, l]) => link(h, l)).join("")}</p>`;

/* ---- live data, with a written-in copy for when the feed is unreachable ---- */
const RECENT = [
  ["2026-10-27", "One On-Prem Account, Two Cloud Identities: Hard-Matching an Existing M365 User to AD", post("hard-match-cloud-user-to-on-prem-ad")],
  ["2026-08-25", "Deploy Microsoft Defender ASR Rules the Audit-to-Block Way", post("Detect-and-Remediate-an-AD-CS-ESC1")],
  ["2026-08-13", "Audit NTLM Usage, Then Restrict It Safely", post("audit-and-restrict-ntlm-lab")],
  ["2026-07-30", "Configure DNS Aging and Scavenging on AD-Integrated DNS", post("configure-dns-aging-scavenging")],
  ["2026-07-09", "Deploy a Group Managed Service Account (gMSA) for a Scheduled Task", post("deploy-gmsa-scheduled-task")],
  ["2026-04-22", "Fix Windows UUID/SID Conflict in EVE-NG Labs", post("fix-windows-uuid-sid-conflict-eve-ng")]
];
const SHEETS = [
  ["/cheatsheet/fortigate/", "FortiGate CLI", "", "System checks, interfaces, routing, policies, NAT, packet capture, debug flow, IPsec and HA."],
  ["/cheatsheet/nmap/", "Nmap", "", "Host discovery, scan techniques, service and OS detection, NSE scripts and timing."],
  ["/cheatsheet/nmap-tables/", "Nmap quick tables", "", "Every flag worth knowing, as reference tables."]
];

const getJson = async (urls) => {
  for (const u of urls) {
    try {
      const r = await fetch(u, { cache: "no-cache" });
      if (r.ok) return await r.json();
    } catch { /* try the next copy */ }
  }
  return null;
};

async function recentPosts() {
  const raw = await getJson(["/blog/assets/js/data/search.json", BLOG + "/assets/js/data/search.json"]);
  const list = raw
    ? raw.map((p) => [String(p.date).slice(0, 10), p.title.replace(/\s*\(Step-by-Step Lab\)/, ""), p.url.startsWith("http") ? p.url : SITE + p.url])
        .sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 6)
    : RECENT;
  return entries(list.map(([d, t, u]) => [u, t, d])) +
    more([BLOG + "/", "All posts"], [BLOG + "/tags/advent-of-cyber/", "Advent of Cyber write-ups"], [BLOG + "/feed.xml", "RSS"]);
}

async function cheatSheets() {
  const raw = await getJson(["/cheatsheet/index.json", SITE + "/cheatsheet/index.json"]);
  const list = raw ? raw.map((c) => [SITE + c.url, c.title, "", c.description]) : SHEETS.map(([u, ...r]) => [SITE + u, ...r]);
  return entries(list) + more([SITE + "/cheatsheet/", "Browse all cheat sheets"]);
}

/* ---- the machines ---- */
export const SERVERS = [
  {
    id: "mgmt01", host: "MGMT01", about: "About me", os: "win",
    prompt: "PS C:\\>", cmd: "Get-ADUser mahmud -Properties *",
    body: () => props([
      ["DisplayName", "Mahmud Elgoueri"],
      ["Title", "System engineer, IT infrastructure"],
      ["Company", "Electron Technology Solutions, since June 2025"],
      ["Office", "Tripoli, Libya"],
      ["Education", "B.Sc. Electrical & Electronic Engineering (Telecommunications), University of Tripoli"],
      ["Languages", "Arabic, English"],
      ["Description", "I work on environments that span on-prem Windows Server and Azure / Entra ID. Day to day that means Active Directory and Group Policy, endpoints and network devices, and writing down how the pieces fit together."]
    ]) + more([SITE + "/#about", "Full profile"], [SITE + "/#experience", "Experience"])
  },
  {
    id: "dc01", host: "DC01", about: "AD and Windows labs", os: "win",
    prompt: "PS C:\\Labs>", cmd: "Get-ChildItem | Sort-Object Date -Descending",
    body: () => entries([
      [post("Detect-and-Remediate-an-AD-CS-ESC1"), "Deploy Defender ASR rules, audit to block", "2026-08", "Find the false positives before the rules find your users."],
      [post("audit-and-restrict-ntlm-lab"), "Audit NTLM usage, then restrict it", "2026-08", "The phased path off NTLM without breaking authentication."],
      [post("configure-dns-aging-scavenging"), "DNS aging and scavenging", "2026-07", "Clear stale records from AD-integrated zones, safely."],
      [post("deploy-gmsa-scheduled-task"), "Run a scheduled task under a gMSA", "2026-07", "Replace a static service-account password with one the domain manages."]
    ])
  },
  {
    id: "sync01", host: "SYNC01", about: "Entra ID and hybrid identity", os: "win",
    prompt: "PS C:\\Hybrid>", cmd: "Get-ChildItem | Sort-Object Date -Descending",
    body: () => entries([
      [post("hard-match-cloud-user-to-on-prem-ad"), "Hard-match a Microsoft 365 user to on-prem AD", "2026-10", "Fix duplicate cloud users without losing the mailbox or OneDrive."],
      [post("windows-hello-for-business-hybrid"), "Windows Hello for Business, hybrid", "2025-10", "Key Trust with MFA, and the blockers that break it in production."],
      [post("azure-for-the-on-prem-sysadmin"), "Azure for the on-prem sysadmin", "2025-07", "What maps over from Windows Server and AD, and what doesn't."]
    ])
  },
  {
    id: "ca01", host: "CA01", about: "Certifications", os: "win",
    prompt: "PS C:\\>", cmd: "Get-ChildItem Cert:\\LocalMachine\\My",
    body: () => `<table class="certs"><thead><tr><th>Issuer</th><th>FriendlyName</th><th>Exam</th></tr></thead><tbody>${[
      ["Microsoft", "Windows Server Hybrid Administrator Associate", "AZ-800, AZ-801"],
      ["Microsoft", "Azure Administrator Associate", "AZ-104"],
      ["Microsoft", "Azure Fundamentals", "AZ-900"],
      ["Fortinet", "Fortinet Certified Associate in Cybersecurity", "FortiGate 7.4 Operator"],
      ["Huawei", "HCIA-Security", "HCIA"]
    ].map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>` +
      more([SITE + "/#certs", "Certifications on the main site"])
  },
  {
    id: "fw01", host: "FW01", about: "Networking and security", os: "forti",
    prompt: "FW01 #", cmd: "show firewall policy",
    body: () => `<pre class="conf">config firewall policy
${[
      "VLAN design and segmentation",
      "FortiGate and pfSense rules",
      "LAN, WAN and VPN troubleshooting",
      "Security hardening"
    ].map((n, i) => `\tedit ${i + 1}\n\t\tset name <b>"${n}"</b>\n\tnext`).join("\n")}
end</pre>` + entries([
      [SITE + "/cheatsheet/fortigate/", "FortiGate CLI cheat sheet", "", "The commands behind the policies."],
      [post("redundancy-protocols-lab"), "Redundancy protocols lab", "", "STP, HSRP and VRRP: what happens when a link drops."]
    ])
  },
  {
    id: "eve01", host: "EVE01", about: "Home lab", os: "ubuntu",
    prompt: "root@eve01:~#", cmd: "cat /etc/motd && ls labs/",
    body: () => para("Where I try the things that shouldn't be tried in production first: virtualisation, Docker, and multi-switch topologies in EVE\u2011NG. Currently extending into SQL, data pipelines and Kubernetes.") +
      entries([
        [post("fix-windows-uuid-sid-conflict-eve-ng"), "Fix the Windows UUID/SID conflict", "2026-04", "Why cloned Windows Server VMs can't join the domain."],
        [post("redundancy-protocols-lab"), "STP, HSRP and VRRP compared", "2025-03", "Three protocols, one topology, and what each does when a link drops."]
      ])
  },
  {
    id: "5gc01", host: "5GC01", about: "5G core project", os: "ubuntu",
    prompt: "mahmud@5gc01:~$", cmd: "cat README.md",
    body: () => `<h2># 5G standalone core</h2>` +
      para("My 2025 graduation project: a full 5G SA core running as a multi-container application on Ubuntu, with the service topology, networking and per-function configuration done in Docker.") +
      para("Prometheus collects the metrics, Grafana shows the KPIs, and the deployment was validated against functional and performance requirements.") +
      props([["Runs on", "Ubuntu, Docker"], ["Monitored with", "Prometheus, Grafana"]]) +
      more([SITE + "/#projects", "Projects on the main site"])
  },
  {
    id: "web01", host: "WEB01", about: "Newest blog posts", os: "ubuntu",
    prompt: "mahmud@web01:~$", cmd: "tail -n 6 /var/www/blog/posts.log",
    body: recentPosts
  },
  {
    id: "docs01", host: "DOCS01", about: "Cheat sheets", os: "ubuntu",
    prompt: "mahmud@docs01:~$", cmd: "ls cheatsheets/",
    body: cheatSheets
  },
  {
    id: "oob01", host: "OOB01", about: "Contact", os: "serial",
    prompt: "OOB01>", cmd: "show contacts",
    body: () => para("Out-of-band access. Works even when everything above it is down.") + entries([
      ["https://www.linkedin.com/in/mahmud-elgoueri/", "LinkedIn", "", "The best way to reach me."],
      ["https://github.com/MahmudEG", "GitHub", "", ""],
      ["https://www.reddit.com/user/Mahmud-Eg/", "Reddit", "", ""]
    ]) + `<p class="more"><button type="button" data-email>Show email address</button></p>`
  }
];

/* Same light obfuscation the rest of the site uses. */
export const email = () => ["mahmudeg2000", "gmail.com"].join("@");
