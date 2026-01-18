import { GoogleGenerativeAI } from "@google/generative-ai";

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(API_KEY);

export const analyzeNeurologicalData = async (formData, steps) => {
    if (!API_KEY || API_KEY === 'your_gemini_api_key_here') {
        throw new Error("Clé API Gemini manquante. Si vous êtes sur Vercel, ajoutez VITE_GEMINI_API_KEY dans les Environment Variables de votre projet.");
    }

    const model = genAI.getGenerativeModel({ model: "gemini-3-flash-preview" });

    // Construct the prompt
    let observationSummary = "Observation Neurologique :\n\n";

    steps.forEach(step => {
        observationSummary += `### ${step.title}\n`;
        step.questions.forEach(q => {
            const value = formData[q.id];
            if (value !== undefined && value !== '' && value !== null) {
                let displayValue = value;
                if (q.type === 'checkbox_group' && Array.isArray(value)) {
                    displayValue = value.map(v => {
                        const opt = q.options?.find(o => o.value === v);
                        return opt ? opt.label : v;
                    }).join(', ');
                } else if (q.type === 'radio' || q.type === 'radio_status') {
                    const opt = q.options?.find(o => o.value === value);
                    displayValue = opt ? opt.label : value;
                }
                observationSummary += `- ${q.label} : ${displayValue}\n`;
            }
        });
        observationSummary += "\n";
    });

    const prompt = `
    Tu es un assistant expert en neurologie. Analyse l'observation neurologique suivante et fournis une analyse structurée en français.
    
    CRITÈRES IMPORTANTS POUR TON ANALYSE :
    - Ne mentionne PAS les informations non renseignées, vides ou sans rapport direct avec la pathologie suspectée.
    - Concentre-toi uniquement sur les signes cliniques significatifs (positifs ou négatifs) qui aident au diagnostic.
    - Évite les généralisations sur les données manquantes.
    - Ta conclusion doit être percutante et basée uniquement sur les éléments présents dans l'observation.

    L'analyse doit comporter trois sections distinctes :
    1. **Synthèse des Symptômes** : Résume les points clés de l'observation.
    2. **Identification des Syndromes** : Identifie les syndromes neurologiques potentiels (ex: syndrome pyramidal, syndrome cérébelleux, etc.).
    3. **Diagnostics Différentiels** : Propose des hypothèses diagnostiques basées sur les données fournies.

    Structure ta réponse en utilisant du Markdown avec des titres clairs pour chaque section.
    
    Voici l'observation :
    ${observationSummary}
    `;

    try {
        const result = await model.generateContent(prompt);
        const response = await result.response;
        return response.text();
    } catch (error) {
        console.error("Gemini API Error details:", error);

        // Extract meaningful error message
        let errorMessage = "Une erreur est survenue lors de l'analyse avec l'IA.";

        if (error.message) {
            if (error.message.includes("API key not valid")) {
                errorMessage = "Clé API non valide. Veuillez vérifier votre clé API Gemini.";
            } else if (error.message.includes("quota")) {
                errorMessage = "Quota épuisé. Veuillez réessayer plus tard ou vérifier votre forfait.";
            } else if (error.message.includes("safety")) {
                errorMessage = "L'analyse a été bloquée par les filtres de sécurité de l'IA.";
            } else {
                errorMessage = `Erreur IA : ${error.message}`;
            }
        }

        throw new Error(errorMessage);
    }
};

export const extractDataFromPDF = async (fileBase64, steps) => {
    if (!API_KEY || API_KEY === 'your_gemini_api_key_here') {
        throw new Error("Clé API Gemini manquante.");
    }

    if (!fileBase64 || fileBase64.length < 100) {
        throw new Error("Le fichier PDF semble vide ou malformé.");
    }

    const model = genAI.getGenerativeModel({
        model: "gemini-3-flash-preview"
    });

    // Create a very lean version of steps for the prompt to save tokens
    const schema = steps.map(step => ({
        t: step.title,
        q: step.questions
            .filter(q => q.type !== 'header' && q.id)
            .map(q => ({
                id: q.id,
                l: q.label,
                t: q.type,
                o: q.options?.map(o => o.value)
            }))
    }));

    const prompt = `
    Tu es un expert médical. Analyse le PDF joint et extrais les données pour remplir une observation neurologique.
    
    CHAMPS ATTENDUS (JSON) :
    ${JSON.stringify(schema)}

    CONSIGNES :
    - Retourne UNIQUEMENT un objet JSON plat : { "field_id": "valeur" }.
    - Pour les 'checkbox_group', retourne un tableau de valeurs : ["opt1", "opt2"].
    - Pour les 'radio', la valeur doit être une des options du schéma.
    - Pour les dates, utilise YYYY-MM-DD.
    - Si un champ n'est pas trouvé, ignore-le (ne mets pas null ou "").
    - Ne réponds que par le JSON, aucun autre texte.
    `;

    try {
        console.log("Sending request to Gemini Flash...");
        const result = await model.generateContent([
            prompt,
            {
                inlineData: {
                    data: fileBase64,
                    mimeType: "application/pdf"
                }
            }
        ]);
        const response = await result.response;
        const text = response.text();
        console.log("Raw response from AI:", text);

        // Remove markdown code blocks if present
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        const cleanJson = jsonMatch ? jsonMatch[0] : text;

        return JSON.parse(cleanJson);
    } catch (error) {
        console.error("Detailed Gemini Extraction Error:", error);

        let msg = error.message || "Erreur inconnue";
        if (msg.includes("API key")) msg = "Clé API invalide ou inactive.";
        if (msg.includes("quota")) msg = "Quota dépassé.";
        if (msg.includes("safety")) msg = "Contenu bloqué par les filtres de sécurité.";

        throw new Error(`Erreur AI: ${msg}`);
    }
};
