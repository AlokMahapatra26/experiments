export type PartnerId = "A" | "B";

export interface AppConfig {
  appTitle: string;
  anniversaryDate: string;
  partnerAName: string;
  partnerBName: string;
}

export interface SessionUser {
  partner: PartnerId;
  name: string;
  exp: number;
}

export interface VideoItem {
  id: string;
  title: string;
  caption: string;
  recordedAt: string;
  location: string;
  tags: string[];
  hasThumb: boolean;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  isFavorite: boolean;
  uploadedBy: PartnerId;
  createdAt: string;
}

export interface PhotoItem {
  id: string;
  title: string;
  caption: string;
  takenAt: string;
  location: string;
  tags: string[];
  mimeType: string;
  sizeBytes: number;
  isFavorite: boolean;
  uploadedBy: PartnerId;
  createdAt: string;
}

export interface NoteItem {
  id: string;
  title: string;
  body: string;
  author: PartnerId;
  isPinned: boolean;
  createdAt: string;
}

export interface BucketItem {
  id: string;
  text: string;
  category: string;
  completed: boolean;
  addedBy: PartnerId;
  createdAt: string;
}

export interface CustomAboutField {
  id: string;
  label: string;
  value: string;
}

export interface CoupleProfile {
  anniversaryDate: string;
  ourStory: string;
  partnerABirthday: string;
  partnerBBirthday: string;
  partnerABio: string;
  partnerBBio: string;
  customFields: CustomAboutField[];
  updatedAt: string;
  hasAvatarA?: boolean;
  hasAvatarB?: boolean;
}

