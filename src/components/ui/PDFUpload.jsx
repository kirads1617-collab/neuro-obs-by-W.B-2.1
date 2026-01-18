import React, { useState } from 'react';
import { Upload, FileText, Loader2, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { extractDataFromPDF } from '../../utils/geminiService';
import { useWizard } from '../../context/WizardContext';
import './PDFUpload.css';

const PDFUpload = ({ onComplete, onCancel }) => {
    const { steps, setBulkFormData } = useWizard();
    const [file, setFile] = useState(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [error, setError] = useState(null);
    const [extractedData, setExtractedData] = useState(null);

    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile && selectedFile.type === 'application/pdf') {
            setFile(selectedFile);
            setError(null);
            analyzeFile(selectedFile);
        } else {
            setError("Veuillez sélectionner un fichier PDF valide.");
        }
    };

    const analyzeFile = async (fileToAnalyze) => {
        setIsAnalyzing(true);
        setError(null);

        try {
            const reader = new FileReader();
            reader.readAsDataURL(fileToAnalyze);
            reader.onload = async () => {
                try {
                    console.log("PDF loading complete, starting AI extraction...");
                    const base64 = reader.result.split(',')[1];
                    const data = await extractDataFromPDF(base64, steps);
                    console.log("AI extraction successful:", data);
                    setExtractedData(data);
                    setIsAnalyzing(false);
                } catch (err) {
                    console.error("Extraction error inside onload:", err);
                    setError("Échec de l'extraction par l'IA : " + err.message);
                    setIsAnalyzing(false);
                }
            };
            reader.onerror = (err) => {
                console.error("FileReader error:", err);
                setError("Erreur lors de la lecture du fichier PDF.");
                setIsAnalyzing(false);
            };
        } catch (err) {
            console.error("Setup error in analyzeFile:", err);
            setError("Échec de l'analyse du PDF. " + err.message);
            setIsAnalyzing(false);
        }
    };

    const handleConfirm = () => {
        setBulkFormData(extractedData);
        onComplete();
    };

    // Helper to get labels for display
    const getLabelForId = (id) => {
        for (const step of steps) {
            const question = step.questions.find(q => q.id === id);
            if (question) return question.label;
        }
        return id;
    };

    if (isAnalyzing) {
        return (
            <div className="pdf-upload-container">
                <div className="analyzing-state">
                    <Loader2 size={48} className="spinner" />
                    <h2>Analyse par l'IA en cours...</h2>
                    <p>Veuillez patienter pendant que nous extrayons les données du patient.</p>
                </div>
            </div>
        );
    }

    if (extractedData) {
        return (
            <div className="pdf-upload-container">
                <div className="verification-view">
                    <div className="flex items-center gap-2 mb-4">
                        <CheckCircle2 color="var(--success-main)" />
                        <h2>Données extraites</h2>
                    </div>
                    <p className="mb-4">Veuillez vérifier les informations suivantes avant de remplir le formulaire :</p>

                    <div className="verification-list">
                        {Object.entries(extractedData).length > 0 ? (
                            Object.entries(extractedData).map(([id, value]) => (
                                <div key={id} className="verification-item">
                                    <span className="item-label">{getLabelForId(id)}</span>
                                    <span className="item-value">
                                        {Array.isArray(value) ? value.join(', ') : String(value)}
                                    </span>
                                </div>
                            ))
                        ) : (
                            <p className="empty-results">Aucune donnée n'a pu être extraite automatiquement.</p>
                        )}
                    </div>

                    <div className="actions">
                        <button onClick={() => setExtractedData(null)} className="btn btn-outline">
                            Recommencer
                        </button>
                        <button onClick={handleConfirm} className="btn btn-primary">
                            Confirmer et Pré-remplir
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="pdf-upload-container">
            <div className="flex justify-between items-center mb-6">
                <h2>Charger Patient</h2>
                <button onClick={onCancel} className="p-1 hover:bg-slate-100 rounded-full transition-colors">
                    <X size={24} color="var(--slate-500)" />
                </button>
            </div>
            <p className="mb-6">Téléchargez un dossier patient (PDF) pour pré-remplir automatiquement l'observation.</p>

            <label className="file-dropzone">
                <Upload size={48} className="upload-icon" />
                <span>Cliquez pour choisir un PDF ou glissez-le ici</span>
                <input
                    type="file"
                    accept=".pdf"
                    onChange={handleFileChange}
                    className="hidden"
                    style={{ display: 'none' }}
                />
            </label>

            {error && (
                <div className="flex items-center gap-2 text-red-500 mt-4 justify-center">
                    <AlertCircle size={20} />
                    <span>{error}</span>
                </div>
            )}

            <div className="mt-8">
                <button onClick={onCancel} className="text-slate-500 hover:text-slate-800 transition-colors">
                    Ignorer et continuer manuellement
                </button>
            </div>
        </div>
    );
};

export default PDFUpload;
