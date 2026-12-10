import type { Timestamp } from 'firebase/firestore';

export const PROJECT_TYPES = [
  'Residencial',
  'Comercial',
  'Interiores',
  'Reforma',
  'Corporativo',
  'Paisagismo',
] as const;

export type ProjectType = (typeof PROJECT_TYPES)[number];

export const PROJECT_STATUSES = [
  'Planejamento',
  'Em andamento',
  'Aguardando aprovação',
  'Concluído',
  'Pausado',
] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

// Validation limits synchronized verbatim with firebase-blueprint.json and firestore.rules
export const FIELD_LIMITS = {
  displayNameMax: 100,
  studioNameMax: 120,
  emailMax: 160,
  projectNameMax: 140,
  clientNameMax: 140,
  clientContactMax: 120,
  addressMax: 240,
  descriptionMax: 4000,
  captionMax: 300,
  updateTextMax: 2000,
  deadlineTitleMax: 180,
  urlMax: 500,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  studioName: string;
  email: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Project {
  id: string;
  ownerId: string;
  name: string;
  clientName: string;
  clientContact: string;
  projectType: ProjectType;
  address: string;
  description: string;
  startDate: string;
  expectedEndDate: string;
  status: ProjectStatus;
  archived: boolean;
  shareToken: string;
  shareEnabled: boolean;
  coverPhotoUrl: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ProjectInput {
  name: string;
  clientName: string;
  clientContact: string;
  projectType: ProjectType;
  address: string;
  description: string;
  startDate: string;
  expectedEndDate: string;
  status: ProjectStatus;
}

export interface ProjectPhoto {
  id: string;
  ownerId: string;
  projectId: string;
  imageUrl: string;
  mediaKey: string;
  caption: string;
  takenAt: string;
  createdAt?: Timestamp;
}

export interface ProjectUpdate {
  id: string;
  ownerId: string;
  projectId: string;
  text: string;
  date: string;
  photoUrl: string;
  photoCaption: string;
  createdAt?: Timestamp;
}

export interface Deadline {
  id: string;
  ownerId: string;
  projectId: string;
  projectName: string;
  title: string;
  dueDate: string;
  completed: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PublicShare {
  id: string;
  ownerId: string;
  projectId: string;
  active: boolean;
  projectName: string;
  projectType: ProjectType;
  description: string;
  status: ProjectStatus;
  studioName: string;
  startDate: string;
  expectedEndDate: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PublicSharePhoto {
  id: string;
  ownerId: string;
  imageUrl: string;
  caption: string;
  takenAt: string;
  createdAt?: Timestamp;
}

export interface PublicShareUpdate {
  id: string;
  ownerId: string;
  text: string;
  date: string;
  photoUrl: string;
  photoCaption: string;
  createdAt?: Timestamp;
}
