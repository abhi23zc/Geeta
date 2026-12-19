import React from 'react';
import { createRoot } from 'react-dom/client';
import type { User } from 'firebase/auth';
import QuizWorkspace from '../src/quiz';
import '../src/style.css';

const user = { uid: 'test-admin', getIdToken: async () => 'test-token' } as unknown as User;
createRoot(document.getElementById('root')!).render(<QuizWorkspace user={user} onBack={() => {}} />);
