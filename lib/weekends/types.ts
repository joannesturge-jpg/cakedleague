export type Member = {
  id: string;
  name: string;
  photo: string | null;
  color: number;
  isOwner: boolean;
  busySaved: boolean;
};

export type EventItem = { id: string; text: string; done: boolean; assigneeIds: string[] };
export type EventComment = { id: string; memberId: string; text: string; createdAt: string };

export type ClubEvent = {
  id: string;
  title: string;
  date: string;
  endDate: string | null;
  startTime: string | null;
  endTime: string | null;
  location: string;
  link: string;
  details: string;
  color: number;
  createdById: string | null;
  updatedById: string | null;
  items: EventItem[];
  comments: EventComment[];
};

export type PollOption = {
  id: string;
  text: string;
  count: number;
  mine: boolean;
  // Empty when the poll hides names.
  voterIds: string[];
};

export type Poll = {
  id: string;
  question: string;
  details: string;
  maxPicks: number;
  anonymous: boolean;
  allowAdd: boolean;
  closesAt: string | null;
  closed: boolean;
  createdById: string | null;
  voterCount: number;
  options: PollOption[];
};

export type ClubState = {
  meId: string;
  inviteCode: string;
  members: Member[];
  busy: Record<string, string[]>;
  events: ClubEvent[];
  polls: Poll[];
};
