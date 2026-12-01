export const IDEA_STATUSES = ["raw", "exploring", "planned", "building", "archived"] as const;
export type IdeaStatus = (typeof IDEA_STATUSES)[number];

export type IdeaDetails = {
  entry_id: string;
  status: IdeaStatus;
  pinned: boolean;
  project: string;
  updated_at: string;
};

export type IdeaNote = {
  id: string;
  entry_id: string;
  body: string;
  created_at: string;
};
