
import React from 'react';
import { AppRouter } from './router';
import { AuthProvider } from './hooks/useAuth';

function App() {
  return (
    <AuthProvider>
      <div className="min-h-screen bg-gray-50 font-sans antialiased">
        <AppRouter />
      </div>
    </AuthProvider>
  );
}

export default App;
