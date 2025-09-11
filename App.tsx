
import React from 'react';
import { AppRouter } from './router';
import { AuthProvider } from './hooks/useAuth';
import Footer from './components/Footer';

function App() {
  return (
    <AuthProvider>
      <div className="min-h-screen bg-gray-50 font-sans antialiased flex flex-col">
        <main className="flex-grow">
          <AppRouter />
        </main>
        <Footer />
      </div>
    </AuthProvider>
  );
}

export default App;
