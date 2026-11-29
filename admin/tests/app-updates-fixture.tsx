import React from 'react';
import { createRoot } from 'react-dom/client';
import type { User } from 'firebase/auth';
import { AppUpdatesWorkspace } from '../src/app-updates';
import '../src/style.css';
const user = { uid: 'test-admin', getIdToken: async () => 'test-token' } as unknown as User;
createRoot(document.getElementById('root')!).render(<main><AppUpdatesWorkspace user={user} onBack={() => {}} /></main>);
