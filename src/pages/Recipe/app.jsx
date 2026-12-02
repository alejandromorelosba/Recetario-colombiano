import react from 'react';
import { createRoot } from 'react-dom/client';
import app from './app.jsx';


const root = createRoot(document.getElementById('root'));
root.render(<app />);

const recipes = createRoot(document.getElementById('recipes'));
