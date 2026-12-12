import type { AvatarColor, Status, TaskState, Theme } from "./constants";

export type TaskSnapshot = { id: string; title: string; icon: string; state: TaskState };

/** What a display may see. No private notes, no guardian identities. */
export type DisplayChild = {
  id: string;
  displayName: string;
  avatarEmoji: string;
  avatarColor: AvatarColor;
  theme: Theme;
  lowStimulation: boolean;
  status: Status;
  starCount: number;
  tasks: TaskSnapshot[];
};

export type GuardianEpisode = {
  id: string;
  status: Exclude<Status, "green">;
  startedAt: string;
  note: string | null;
  startedByName: string | null;
  /** Red episodes: whether the reminder threshold has passed. */
  reminderDue: boolean;
};

export type GuardianChild = DisplayChild & {
  allowRed: boolean;
  birthYear: number | null;
  episode: GuardianEpisode | null;
  pendingCount: number;
};

export type DisplaySnapshot = {
  familyName: string;
  displayId: string;
  children: DisplayChild[];
};

export type GuardianSnapshot = {
  familyName: string;
  redReminderMinutes: number;
  children: GuardianChild[];
};
