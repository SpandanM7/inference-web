'use client';
import { useState, useRef } from 'react';
import JSZip from 'jszip';
import MedicalViewer from '../components/MedicalViewer';

export default function Home() {
  const [files, setFiles] = useState({ t1: null, t1ce: null, t2: null, flair: null });
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);
  
  // Data states from the backend
  const [metrics, setMetrics] = useState(null);
  const [models, setModels] = useState({});

  // --- SMART DRAG AND DROP LOGIC ---
  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const processFiles = (fileList) => {
    const newFiles = { ...files };
    Array.from(fileList).forEach(file => {
      const name = file.name.toLowerCase();
      // Crucial: Check for 't1ce' BEFORE 't1' so it doesn't get miscategorized
      if (name.includes('t1ce')) newFiles.t1ce = file;
      else if (name.includes('t1')) newFiles.t1 = file;
      else if (name.includes('t2')) newFiles.t2 = file;
      else if (name.includes('flair')) newFiles.flair = file;
    });
    setFiles(newFiles);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    processFiles(e.dataTransfer.files);
  };

  const handleFileInputChange = (e) => {
    processFiles(e.target.files);
  };
  // ---------------------------------

  const handleRunInference = async (e) => {
    e.preventDefault();
    if (!files.t1 || !files.t1ce || !files.t2 || !files.flair) {
      alert("Missing files! Please ensure T1, T1ce, T2, and FLAIR are all uploaded.");
      return;
    }

    setLoading(true);
    setStatusText("Uploading to Colab GPU... (Watch Colab console for live progress!)");
    setMetrics(null);
    setModels({});

    const formData = new FormData();
    formData.append('t1', files.t1);
    formData.append('t1ce', files.t1ce);
    formData.append('t2', files.t2);
    formData.append('flair', files.flair);

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/predict`, {
        method: 'POST',
        headers: { 'ngrok-skip-browser-warning': '69420' },
        body: formData,
      });

      if (!response.ok) throw new Error("API Request Failed or Timed Out.");

      setStatusText("Inference complete! Unpacking 3D models in browser...");

      const blob = await response.blob();
      const zip = await JSZip.loadAsync(blob);

      const metricsStr = await zip.file("metrics.json").async("string");
      setMetrics(JSON.parse(metricsStr));

      const loadGlbUrl = async (path) => {
        const file = zip.file(path);
        if (!file) return null;
        return URL.createObjectURL(await file.async("blob"));
      };

      setModels({
        brain: await loadGlbUrl("mesh/brain.glb"),
        necrotic_core: await loadGlbUrl("mesh/necrotic_core.glb"),
        edema: await loadGlbUrl("mesh/edema.glb"),
        enhancing_tumor: await loadGlbUrl("mesh/enhancing_tumor.glb")
      });
      
      setStatusText("Dashboard Ready.");
    } catch (error) {
      console.error(error);
      setStatusText("Error: Could not process scans. Check Colab logs.");
    } finally {
      setLoading(false);
    }
  };

  // Helper to render file status badges
  const FileBadge = ({ type, file }) => (
    <div style={{ 
      padding: '10px 15px', 
      borderRadius: '6px', 
      background: file ? '#dcfce7' : '#fee2e2',
      color: file ? '#166534' : '#991b1b',
      border: `1px solid ${file ? '#bbf7d0' : '#fecaca'}`,
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center'
    }}>
      <strong style={{ textTransform: 'uppercase' }}>{type}</strong>
      <span style={{ fontSize: '0.85rem' }}>{file ? file.name : 'Missing'}</span>
    </div>
  );

  return (
    <main style={{ padding: '40px', maxWidth: '1000px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h1>Brain Tumor XAI Dashboard</h1>
      <p style={{ color: '#666' }}>Drag and drop all 4 NIfTI modalities at once.</p>

      {/* --- SMART DRAG & DROP ZONE --- */}
      <div 
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current.click()}
        style={{
          border: `2px dashed ${isDragging ? '#0070f3' : '#ccc'}`,
          background: isDragging ? '#f0f7ff' : '#fafafa',
          padding: '40px',
          textAlign: 'center',
          borderRadius: '12px',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
          marginBottom: '20px'
        }}
      >
        <input 
          type="file" 
          multiple 
          accept=".nii.gz" 
          ref={fileInputRef} 
          onChange={handleFileInputChange} 
          style={{ display: 'none' }} 
        />
        <h3 style={{ color: '#333', margin: '0 0 10px 0' }}>
          {isDragging ? "Drop MRIs here!" : "Click or Drag & Drop MRIs here"}
        </h3>
        <p style={{ color: '#888', margin: 0, fontSize: '14px' }}>
          Upload T1, T1ce, T2, and FLAIR (.nii.gz). We will sort them automatically.
        </p>
      </div>

      {/* File Status Indicator */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '20px' }}>
        <FileBadge type="t1" file={files.t1} />
        <FileBadge type="t1ce" file={files.t1ce} />
        <FileBadge type="t2" file={files.t2} />
        <FileBadge type="flair" file={files.flair} />
      </div>

      {/* Run Button */}
      <button 
        onClick={handleRunInference} 
        disabled={loading} 
        style={{ 
          width: '100%', padding: '15px', 
          background: loading ? '#999' : '#0070f3', 
          color: 'white', border: 'none', borderRadius: '8px', 
          fontSize: '16px', fontWeight: 'bold', cursor: loading ? 'not-allowed' : 'pointer' 
        }}
      >
        {loading ? statusText : "Run Full 3D Pipeline"}
      </button>
      {/* ------------------------------- */}

      {/* Results Dashboard */}
      {metrics && (
        <div style={{ marginTop: '40px', borderTop: '2px solid #eaeaea', paddingTop: '30px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '40px' }}>
            
            {/* Left Column: Metrics JSON Data */}
            <div>
              <h2>Patient Summary</h2>
              <p><strong>Patient ID:</strong> {metrics.patient_name}</p>
              <p><strong>Hemisphere:</strong> {metrics.spatial?.hemisphere}</p>
              <p><strong>Multifocal:</strong> {metrics.spatial?.multifocal}</p>
              
              <h3 style={{ marginTop: '20px' }}>Volumes</h3>
              <ul style={{ listStyle: 'none', padding: 0 }}>
                {Object.entries(metrics.volumes_cm3).map(([cls, vol]) => (
                  <li key={cls} style={{ marginBottom: '8px' }}>
                    <span style={{ fontWeight: 'bold' }}>{cls}:</span> {vol.toFixed(2)} cm³
                  </li>
                ))}
              </ul>

              <h3 style={{ marginTop: '20px' }}>XAI Intelligence</h3>
              <p><strong>Top Modality:</strong> {metrics.xai.top_modality}</p>
              <p><strong>Saliency Agreement:</strong> {metrics.xai.saliency_agreement_label}</p>
            </div>

            {/* Right Column: 3D Viewer */}
            <div>
              <h2>Interactive 3D Tumor Mesh</h2>
              <MedicalViewer models={models} />
              <p style={{ fontSize: '12px', color: '#888', marginTop: '10px' }}>
                *Use mouse to rotate, scroll to zoom. Blue = Enhancing, Green = Edema, Red = Necrotic.
              </p>
            </div>

          </div>
        </div>
      )}
    </main>
  );
}