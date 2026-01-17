'use client';

import { useAuth } from '@/context/AuthContext';
import { useState } from 'react';

const BACKEND_URL = 'http://localhost:8081/api/v1/poctaserwis/test/hello';



export default function Home() {
  const { token, login, callBackend } = useAuth();
  const [out, setOut] = useState('');

  async function testApi() {
    const r = await callBackend(BACKEND_URL);
    setOut(r);
  }

  return (
    <div style={{ padding: 20 }}>

      <button onClick={login}>Login</button>

      {token && (
        <>
          <h3>Token</h3>
          <textarea value={token} readOnly rows={4} style={{ width: '100%' }} />

          <button onClick={testApi}>Backend</button>
          <pre>{out}</pre>
        </>
      )}
    </div>
  );
}
