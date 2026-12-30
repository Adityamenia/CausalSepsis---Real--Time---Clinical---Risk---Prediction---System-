import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ClinicalProvider } from './context/ClinicalContext';
import Layout from './components/Layout';
import WardOverview from './components/WardOverview';
import PatientDetail from './components/PatientDetail';
import ModelExplainer from './components/ModelExplainer';
import Settings from './components/Settings';
import './index.css';

function App() {
  return (
    <ClinicalProvider>
      <Router>
        <Layout>
          <Routes>
            <Route path="/" element={<WardOverview />} />
            <Route path="/patient/:id" element={<PatientDetail />} />
            <Route path="/causal-models" element={<ModelExplainer />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </Router>
    </ClinicalProvider>
  );
}

export default App;
