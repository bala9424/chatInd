import React from 'react';
import { SocketProvider, useSocket } from './context/SocketContext';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import ErrorBoundary from './components/ErrorBoundary';

function MainApp() {
  const { user } = useSocket();

  if (!user) {
    return <Login />;
  }

  return <Dashboard />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <SocketProvider>
        <MainApp />
      </SocketProvider>
    </ErrorBoundary>
  );
}
