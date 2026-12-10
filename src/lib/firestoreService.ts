import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  FIELD_LIMITS,
  type Deadline,
  type Project,
  type ProjectInput,
  type ProjectPhoto,
  type ProjectUpdate,
  type PublicShare,
  type PublicSharePhoto,
  type PublicShareUpdate,
  type UserProfile,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function normalizeOptionalDate(value: string): string {
  const trimmed = value.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : '';
}

export function generateShareToken(): string {
  const bytes = new Uint8Array(24);
  window.crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// --- User Profile ---

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email: string,
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const safeName = clampString(displayName || email.split('@')[0] || 'Arquiteto', FIELD_LIMITS.displayNameMax);
    const safeEmail = clampString(email, FIELD_LIMITS.emailMax);
    const newProfile = {
      uid,
      displayName: safeName,
      studioName: '',
      email: safeEmail,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, newProfile);
    const createdSnap = await getDoc(userRef);
    return (createdSnap.data() as UserProfile) ?? {
      uid,
      displayName: safeName,
      studioName: '',
      email: safeEmail,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  displayName: string,
  studioName: string,
  email: string,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      displayName: clampString(displayName || 'Arquiteto', FIELD_LIMITS.displayNameMax),
      studioName: clampString(studioName, FIELD_LIMITS.studioNameMax),
      email: clampString(email, FIELD_LIMITS.emailMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Projects ---

export function subscribeProjects(
  uid: string,
  onData: (projects: Project[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'projects';
  const q = query(
    collection(db, 'projects'),
    where('ownerId', '==', uid),
    limit(150),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Project[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Project, 'id'>),
      }));
      items.sort((a, b) => {
        const tA = a.updatedAt?.toMillis?.() ?? 0;
        const tB = b.updatedAt?.toMillis?.() ?? 0;
        return tB - tA;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export async function createProject(uid: string, input: ProjectInput): Promise<string> {
  const path = 'projects';
  try {
    const projectRef = doc(collection(db, 'projects'));
    await setDoc(projectRef, {
      ownerId: uid,
      name: clampString(input.name, FIELD_LIMITS.projectNameMax),
      clientName: clampString(input.clientName, FIELD_LIMITS.clientNameMax),
      clientContact: clampString(input.clientContact, FIELD_LIMITS.clientContactMax),
      projectType: input.projectType,
      address: clampString(input.address, FIELD_LIMITS.addressMax),
      description: clampString(input.description, FIELD_LIMITS.descriptionMax),
      startDate: normalizeOptionalDate(input.startDate),
      expectedEndDate: normalizeOptionalDate(input.expectedEndDate),
      status: input.status,
      archived: false,
      shareToken: '',
      shareEnabled: false,
      coverPhotoUrl: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return projectRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProjectDetails(
  project: Project,
  input: ProjectInput,
  studioName: string,
): Promise<void> {
  const path = `projects/${project.id}`;
  try {
    const projectRef = doc(db, 'projects', project.id);
    const cleaned = {
      name: clampString(input.name, FIELD_LIMITS.projectNameMax),
      clientName: clampString(input.clientName, FIELD_LIMITS.clientNameMax),
      clientContact: clampString(input.clientContact, FIELD_LIMITS.clientContactMax),
      projectType: input.projectType,
      address: clampString(input.address, FIELD_LIMITS.addressMax),
      description: clampString(input.description, FIELD_LIMITS.descriptionMax),
      startDate: normalizeOptionalDate(input.startDate),
      expectedEndDate: normalizeOptionalDate(input.expectedEndDate),
      status: input.status,
      updatedAt: serverTimestamp(),
    };
    await updateDoc(projectRef, cleaned);

    if (project.shareToken) {
      const shareRef = doc(db, 'publicShares', project.shareToken);
      const shareSnap = await getDoc(shareRef);
      if (shareSnap.exists()) {
        await updateDoc(shareRef, {
          active: project.shareEnabled,
          projectName: cleaned.name,
          projectType: cleaned.projectType,
          description: cleaned.description,
          status: cleaned.status,
          studioName: clampString(studioName, FIELD_LIMITS.studioNameMax),
          startDate: cleaned.startDate,
          expectedEndDate: cleaned.expectedEndDate,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setProjectArchived(projectId: string, archived: boolean): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      archived,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setProjectCoverPhoto(projectId: string, imageUrl: string): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      coverPhotoUrl: clampString(imageUrl, FIELD_LIMITS.urlMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Photos ---

export function subscribeProjectPhotos(
  projectId: string,
  onData: (photos: ProjectPhoto[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `projects/${projectId}/photos`;
  const q = query(collection(db, 'projects', projectId, 'photos'), limit(150));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ProjectPhoto[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ProjectPhoto, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export async function addProjectPhoto(
  uid: string,
  project: Project,
  data: { imageUrl: string; mediaKey: string; caption: string; takenAt: string },
): Promise<string> {
  const path = `projects/${project.id}/photos`;
  try {
    const photoRef = doc(collection(db, 'projects', project.id, 'photos'));
    const safeCaption = clampString(data.caption, FIELD_LIMITS.captionMax);
    const safeTakenAt = normalizeOptionalDate(data.takenAt) || new Date().toISOString().slice(0, 10);
    const safeUrl = clampString(data.imageUrl, FIELD_LIMITS.urlMax);

    await setDoc(photoRef, {
      ownerId: uid,
      projectId: project.id,
      imageUrl: safeUrl,
      mediaKey: clampString(data.mediaKey, 200),
      caption: safeCaption,
      takenAt: safeTakenAt,
      createdAt: serverTimestamp(),
    });

    if (!project.coverPhotoUrl) {
      await updateDoc(doc(db, 'projects', project.id), {
        coverPhotoUrl: safeUrl,
        updatedAt: serverTimestamp(),
      });
    }

    if (project.shareToken) {
      const shareRef = doc(db, 'publicShares', project.shareToken);
      const shareSnap = await getDoc(shareRef);
      if (shareSnap.exists()) {
        await setDoc(doc(db, 'publicShares', project.shareToken, 'photos', photoRef.id), {
          ownerId: uid,
          imageUrl: safeUrl,
          caption: safeCaption,
          takenAt: safeTakenAt,
          createdAt: serverTimestamp(),
        });
      }
    }

    return photoRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProjectPhotoCaption(
  project: Project,
  photoId: string,
  caption: string,
  takenAt: string,
): Promise<void> {
  const path = `projects/${project.id}/photos/${photoId}`;
  try {
    const safeCaption = clampString(caption, FIELD_LIMITS.captionMax);
    const safeTakenAt = normalizeOptionalDate(takenAt) || new Date().toISOString().slice(0, 10);
    await updateDoc(doc(db, 'projects', project.id, 'photos', photoId), {
      caption: safeCaption,
      takenAt: safeTakenAt,
    });

    if (project.shareToken) {
      const publicPhotoRef = doc(db, 'publicShares', project.shareToken, 'photos', photoId);
      const snap = await getDoc(publicPhotoRef);
      if (snap.exists()) {
        await updateDoc(publicPhotoRef, {
          caption: safeCaption,
          takenAt: safeTakenAt,
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProjectPhotoRecord(
  project: Project,
  photo: ProjectPhoto,
  remainingPhotos: ProjectPhoto[],
): Promise<void> {
  const path = `projects/${project.id}/photos/${photo.id}`;
  try {
    await deleteDoc(doc(db, 'projects', project.id, 'photos', photo.id));

    if (project.shareToken) {
      const publicPhotoRef = doc(db, 'publicShares', project.shareToken, 'photos', photo.id);
      const snap = await getDoc(publicPhotoRef);
      if (snap.exists()) {
        await deleteDoc(publicPhotoRef);
      }
    }

    if (project.coverPhotoUrl === photo.imageUrl) {
      const nextCover = remainingPhotos.find((p) => p.id !== photo.id)?.imageUrl ?? '';
      await updateDoc(doc(db, 'projects', project.id), {
        coverPhotoUrl: nextCover,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Updates ---

export function subscribeProjectUpdates(
  projectId: string,
  onData: (updates: ProjectUpdate[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `projects/${projectId}/updates`;
  const q = query(collection(db, 'projects', projectId, 'updates'), limit(150));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ProjectUpdate[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ProjectUpdate, 'id'>),
      }));
      items.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        const tA = a.createdAt?.toMillis?.() ?? 0;
        const tB = b.createdAt?.toMillis?.() ?? 0;
        return tB - tA;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export async function addProjectUpdate(
  uid: string,
  project: Project,
  data: { text: string; date: string; photoUrl: string; photoCaption: string },
): Promise<string> {
  const path = `projects/${project.id}/updates`;
  try {
    const updateRef = doc(collection(db, 'projects', project.id, 'updates'));
    const safeText = clampString(data.text, FIELD_LIMITS.updateTextMax);
    const safeDate = normalizeOptionalDate(data.date) || new Date().toISOString().slice(0, 10);
    const safePhotoUrl = clampString(data.photoUrl, FIELD_LIMITS.urlMax);
    const safePhotoCaption = clampString(data.photoCaption, FIELD_LIMITS.captionMax);

    await setDoc(updateRef, {
      ownerId: uid,
      projectId: project.id,
      text: safeText,
      date: safeDate,
      photoUrl: safePhotoUrl,
      photoCaption: safePhotoCaption,
      createdAt: serverTimestamp(),
    });

    if (project.shareToken) {
      const shareRef = doc(db, 'publicShares', project.shareToken);
      const shareSnap = await getDoc(shareRef);
      if (shareSnap.exists()) {
        await setDoc(doc(db, 'publicShares', project.shareToken, 'updates', updateRef.id), {
          ownerId: uid,
          text: safeText,
          date: safeDate,
          photoUrl: safePhotoUrl,
          photoCaption: safePhotoCaption,
          createdAt: serverTimestamp(),
        });
      }
    }

    return updateRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteProjectUpdate(project: Project, updateId: string): Promise<void> {
  const path = `projects/${project.id}/updates/${updateId}`;
  try {
    await deleteDoc(doc(db, 'projects', project.id, 'updates', updateId));
    if (project.shareToken) {
      const publicUpdateRef = doc(db, 'publicShares', project.shareToken, 'updates', updateId);
      const snap = await getDoc(publicUpdateRef);
      if (snap.exists()) {
        await deleteDoc(publicUpdateRef);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Deadlines ---

export function subscribeDeadlines(
  uid: string,
  onData: (deadlines: Deadline[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'deadlines';
  const q = query(collection(db, 'deadlines'), where('ownerId', '==', uid), limit(200));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Deadline[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Deadline, 'id'>),
      }));
      items.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export async function createDeadline(
  uid: string,
  data: { projectId: string; projectName: string; title: string; dueDate: string },
): Promise<string> {
  const path = 'deadlines';
  try {
    const deadlineRef = doc(collection(db, 'deadlines'));
    await setDoc(deadlineRef, {
      ownerId: uid,
      projectId: data.projectId,
      projectName: clampString(data.projectName, FIELD_LIMITS.projectNameMax),
      title: clampString(data.title, FIELD_LIMITS.deadlineTitleMax),
      dueDate: normalizeOptionalDate(data.dueDate) || new Date().toISOString().slice(0, 10),
      completed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return deadlineRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleDeadlineCompleted(deadlineId: string, completed: boolean): Promise<void> {
  const path = `deadlines/${deadlineId}`;
  try {
    await updateDoc(doc(db, 'deadlines', deadlineId), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDeadline(deadlineId: string): Promise<void> {
  const path = `deadlines/${deadlineId}`;
  try {
    await deleteDoc(doc(db, 'deadlines', deadlineId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Client Sharing ---

async function populatePublicShareSubcollections(
  uid: string,
  projectId: string,
  shareToken: string,
): Promise<void> {
  const [photosSnap, updatesSnap] = await Promise.all([
    getDocs(query(collection(db, 'projects', projectId, 'photos'), limit(150))),
    getDocs(query(collection(db, 'projects', projectId, 'updates'), limit(150))),
  ]);

  const batch = writeBatch(db);
  for (const photoDoc of photosSnap.docs) {
    const d = photoDoc.data() as Omit<ProjectPhoto, 'id'>;
    batch.set(doc(db, 'publicShares', shareToken, 'photos', photoDoc.id), {
      ownerId: uid,
      imageUrl: clampString(d.imageUrl, FIELD_LIMITS.urlMax),
      caption: clampString(d.caption, FIELD_LIMITS.captionMax),
      takenAt: d.takenAt,
      createdAt: serverTimestamp(),
    });
  }
  for (const updateDocItem of updatesSnap.docs) {
    const d = updateDocItem.data() as Omit<ProjectUpdate, 'id'>;
    batch.set(doc(db, 'publicShares', shareToken, 'updates', updateDocItem.id), {
      ownerId: uid,
      text: clampString(d.text, FIELD_LIMITS.updateTextMax),
      date: d.date,
      photoUrl: clampString(d.photoUrl, FIELD_LIMITS.urlMax),
      photoCaption: clampString(d.photoCaption, FIELD_LIMITS.captionMax),
      createdAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

export async function enableOrCreateShareLink(
  uid: string,
  project: Project,
  studioName: string,
): Promise<string> {
  const token = project.shareToken || generateShareToken();
  const path = `publicShares/${token}`;
  try {
    const shareRef = doc(db, 'publicShares', token);
    const existingSnap = await getDoc(shareRef);

    if (existingSnap.exists()) {
      await updateDoc(shareRef, {
        active: true,
        projectName: clampString(project.name, FIELD_LIMITS.projectNameMax),
        projectType: project.projectType,
        description: clampString(project.description, FIELD_LIMITS.descriptionMax),
        status: project.status,
        studioName: clampString(studioName, FIELD_LIMITS.studioNameMax),
        startDate: project.startDate,
        expectedEndDate: project.expectedEndDate,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(shareRef, {
        ownerId: uid,
        projectId: project.id,
        active: true,
        projectName: clampString(project.name, FIELD_LIMITS.projectNameMax),
        projectType: project.projectType,
        description: clampString(project.description, FIELD_LIMITS.descriptionMax),
        status: project.status,
        studioName: clampString(studioName, FIELD_LIMITS.studioNameMax),
        startDate: project.startDate,
        expectedEndDate: project.expectedEndDate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await populatePublicShareSubcollections(uid, project.id, token);
    }

    await updateDoc(doc(db, 'projects', project.id), {
      shareToken: token,
      shareEnabled: true,
      updatedAt: serverTimestamp(),
    });

    return token;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function disableShareLink(project: Project): Promise<void> {
  if (!project.shareToken) return;
  const path = `publicShares/${project.shareToken}`;
  try {
    await updateDoc(doc(db, 'publicShares', project.shareToken), {
      active: false,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'projects', project.id), {
      shareToken: project.shareToken,
      shareEnabled: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function regenerateShareLink(
  uid: string,
  project: Project,
  studioName: string,
): Promise<string> {
  const oldToken = project.shareToken;
  const newToken = generateShareToken();
  const path = `publicShares/${newToken}`;

  try {
    await setDoc(doc(db, 'publicShares', newToken), {
      ownerId: uid,
      projectId: project.id,
      active: true,
      projectName: clampString(project.name, FIELD_LIMITS.projectNameMax),
      projectType: project.projectType,
      description: clampString(project.description, FIELD_LIMITS.descriptionMax),
      status: project.status,
      studioName: clampString(studioName, FIELD_LIMITS.studioNameMax),
      startDate: project.startDate,
      expectedEndDate: project.expectedEndDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await populatePublicShareSubcollections(uid, project.id, newToken);

    await updateDoc(doc(db, 'projects', project.id), {
      shareToken: newToken,
      shareEnabled: true,
      updatedAt: serverTimestamp(),
    });

    if (oldToken) {
      const [oldPhotos, oldUpdates] = await Promise.all([
        getDocs(query(collection(db, 'publicShares', oldToken, 'photos'), limit(150))),
        getDocs(query(collection(db, 'publicShares', oldToken, 'updates'), limit(150))),
      ]);
      const batch = writeBatch(db);
      for (const p of oldPhotos.docs) batch.delete(p.ref);
      for (const u of oldUpdates.docs) batch.delete(u.ref);
      batch.delete(doc(db, 'publicShares', oldToken));
      await batch.commit();
    }

    return newToken;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublicShareBundle(shareToken: string): Promise<{
  share: PublicShare;
  photos: PublicSharePhoto[];
  updates: PublicShareUpdate[];
} | null> {
  if (!/^[a-zA-Z0-9_-]{24,64}$/.test(shareToken)) {
    return null;
  }

  try {
    const shareRef = doc(db, 'publicShares', shareToken);
    const shareSnap = await getDoc(shareRef);
    if (!shareSnap.exists()) {
      return null;
    }

    const shareData = shareSnap.data() as Omit<PublicShare, 'id'>;
    if (!shareData.active) {
      return null;
    }

    const [photosSnap, updatesSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'publicShares', shareToken, 'photos'),
          orderBy('takenAt', 'desc'),
          limit(150),
        ),
      ),
      getDocs(
        query(
          collection(db, 'publicShares', shareToken, 'updates'),
          orderBy('date', 'desc'),
          limit(150),
        ),
      ),
    ]);

    const photos: PublicSharePhoto[] = photosSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PublicSharePhoto, 'id'>),
    }));

    const updates: PublicShareUpdate[] = updatesSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PublicShareUpdate, 'id'>),
    }));

    return {
      share: { id: shareSnap.id, ...shareData },
      photos,
      updates,
    };
  } catch {
    return null;
  }
}
