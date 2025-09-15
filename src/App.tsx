import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';

// Use Vercel-inspired minimal design
import { VercelHome } from './pages/VercelHome';
import { SimpleWorkspace } from './pages/SimpleWorkspace';
import { Projects } from './pages/Projects';
import { BuffaloResources } from './pages/BuffaloResources';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<VercelHome />} />
        <Route path="/workspace/:code" element={<SimpleWorkspace />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/resources" element={<BuffaloResources />} />
      </Routes>
    </Router>
  );
}

export default App;
