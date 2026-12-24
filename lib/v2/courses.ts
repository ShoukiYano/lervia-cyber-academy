export const paths = [
  "IT Fundamentals",
  "Linux Fundamentals",
  "Linux Administrator",
  "Network Fundamentals",
  "Web Application Fundamentals",
  "Cyber Security Fundamentals",
  "Security Assessment Fundamentals",
  "SOC Analyst",
  "Blue Team Specialist",
  "Digital Forensics",
  "Incident Responder",
  "Cloud Security",
  "Secure Software Developer",
  "Security Engineer",
  "Cyber Security Specialist",
];
export const modules = [
  "1 Genesis ctf1",
  "2 Phantom ctf2",
  "7 Shadow Archive",
  "4 ctf6 ctf8",
  "5 ctf9 Mirage",
  "6 Sentinel soc1",
  "7 ctf14 Oracle",
  "8 soc2 soc4",
  "6 case8 soc3",
  "9 ctf20 case7",
  "10 Blackout soc5",
  "4 ctf26 ctf27",
  "5 ctf13 case5",
  "8 Echo case9",
  "10 case10 Nightmare",
];
export function courseFor(id?: string) {
  const i = paths.findIndex((_, n) => id === "exam" + n);
  return i < 0
    ? null
    : {
        name: paths[i],
        room: Number(modules[i].split(" ")[0]),
        tasks: modules[i].split(" ").slice(1),
      };
}
