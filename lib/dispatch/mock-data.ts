/**
 * PLACEHOLDER DATA for jobs and technicians.
 * Only the *.service.ts files import this. When the backend is live
 * (NEXT_PUBLIC_USE_MOCK_DATA=false) nothing here is used and the file can be deleted.
 */
import type { Job, Technician } from "./types";

/** The "today" used in placeholder mode. With a real backend, today = the browser's date. */
export const MOCK_TODAY = "2026-12-08";

export const MOCK_TECHNICIANS: Technician[] = [
  { name: "Elton Ayongah", role: "Valuer", location: "YWCA", initials: "EA", color: "blue" },
  { name: "Leonard Mtila", role: "Elite", location: "YWCA", initials: "LM", color: "violet" },
  { name: "Peterson Wambugu", role: "Elite", location: "YWCA", initials: "PW", color: "amber" },
  { name: "Moreen Nduta", role: "Trainee", location: "YWCA", initials: "MN", color: "rose" },
  { name: "Tonny Mbeja", role: "Valuer", location: "Applewood", initials: "TM", color: "green" },
  { name: "Francis Njenga", role: "Valuer", location: "Buru Buru", initials: "FN", color: "slate" },
  { name: "Wanjiku Kamau", role: "Elite", location: "Kikuyu", initials: "WK", color: "cyan" },
];

const day = MOCK_TODAY;

const activity = {
  receivedAt: "Dec 7, 2026 at 4:18 PM",
  assignedBy: "Jordan Mwangi",
  assignedAt: "Dec 7, 2026 at 4:22 PM",
};

const elton: Job[] = ["08:00", "08:00", "08:00", "09:00", "09:00", "09:00", "10:00", "10:00"].map((time, i) => ({
  id: `JC${12345 + i}`,
  client: [
    "Premier Credit",
    "Jubilee Insurance",
    "NCBA Leasing",
    "Britam Holdings",
    "Mogo Kenya",
    "CIC Insurance",
    "Absa Asset Finance",
    "Family Bank",
  ][i],
  service: i === 1 ? "Installation" : i === 5 ? "De-installation" : "Valuation",
  technician: "Elton Ayongah",
  location: ["YWCA", "Buru Buru", "Applewood", "Kikuyu"][i % 4],
  date: day,
  time,
  duration: i === 1 ? 180 : i === 5 ? 120 : 60,
  status: i === 0 ? "In progress" : "Scheduled",
  notes: "Please confirm vehicle access with the client before arrival.",
  source: i === 0 ? "Dispatcher entry" : "Eezy Track import",
}));

const others: Job[] = [
  {
    id: "JC12366",
    client: "Horizon Motors",
    service: "Installation",
    technician: "Elton Ayongah",
    location: "YWCA",
    date: day,
    time: "08:00",
    duration: 180,
    status: "Pending",
    notes: "Incoming assignment — technician slot already occupied.",
    source: "Incoming jobcard",
  },
  {
    id: "JC12353",
    client: "Premier Credit",
    service: "Installation",
    technician: "Leonard Mtila",
    location: "YWCA",
    date: day,
    time: "10:30",
    duration: 180,
    status: "Scheduled",
    notes: "Install tracking unit and verify signal.",
    source: "Dispatcher entry",
  },
  {
    id: "JC12354",
    client: "De Yard Auto",
    service: "Valuation",
    technician: "Leonard Mtila",
    location: "YWCA",
    date: day,
    time: "14:00",
    duration: 60,
    status: "Scheduled",
    notes: "Standard pre-finance valuation.",
    source: "Eezy Track import",
  },
  {
    id: "JC12355",
    client: "Buru Buru Motors",
    service: "Valuation",
    technician: "Peterson Wambugu",
    location: "Buru Buru",
    date: day,
    time: "08:30",
    duration: 60,
    status: "Scheduled",
    notes: "Client requested morning appointment.",
    source: "Dispatcher entry",
  },
  {
    id: "JC12356",
    client: "Valley Auto Centre",
    service: "Valuation",
    technician: "Peterson Wambugu",
    location: "Buru Buru",
    date: day,
    time: "10:00",
    duration: 60,
    status: "Scheduled",
    notes: "Bring inspection checklist.",
    source: "Dispatcher entry",
  },
  {
    id: "JC12357",
    client: "Crown Motors",
    service: "Installation",
    technician: "Moreen Nduta",
    location: "YWCA",
    date: day,
    time: "12:30",
    duration: 180,
    status: "Scheduled",
    notes: "Fitment at service bay 4.",
    source: "Eezy Track import",
  },
  {
    id: "JC12358",
    client: "De Yard Auto",
    service: "Valuation",
    technician: "Tonny Mbeja",
    location: "Applewood",
    date: day,
    time: "14:00",
    duration: 60,
    status: "Scheduled",
    notes: "Vehicle available at reception.",
    source: "Dispatcher entry",
  },
  {
    id: "JC12359",
    client: "Kikuyu Auto",
    service: "De-installation",
    technician: "Francis Njenga",
    location: "Buru Buru",
    date: day,
    time: "10:30",
    duration: 180,
    status: "Scheduled",
    notes: "Remove existing tracker.",
    source: "Dispatcher entry",
  },
  {
    id: "JC12360",
    client: "Kifaru Motors",
    service: "Inspection",
    technician: "Wanjiku Kamau",
    location: "Kikuyu",
    date: day,
    time: "08:00",
    duration: 60,
    status: "Scheduled",
    notes: "Confirm chassis number on arrival.",
    source: "Eezy Track import",
  },
];

export const MOCK_JOBS: Job[] = [...elton, ...others].map((job) => ({ ...activity, ...job }));
