import React, { useState, useEffect } from 'react';
import { Button } from './components/Button';
import { ImageUpload } from './components/ImageUpload';
import { SpotlightCard } from './components/SpotlightCard';
import { OnboardingOverlay } from './components/OnboardingOverlay';
import { LoadingDisplay } from './components/LoadingDisplay';
import { ChatBot } from './components/ChatBot';
import { FileData, AppState, ImageQuality, VehicleAngle } from './types';
import { generateVehicleImage, generateTyreFitment, editVehicleImage } from './services/geminiService';

const App: React.FC = () => {
  const [vehicleImage, setVehicleImage] = useState<FileData | null>(null);
  const [rimImage, setRimImage] = useState<FileData | null>(null);
  // Stage 2: Tyre
  const [tyreImage, setTyreImage] = useState<FileData | null>(null);
  
  // History State for Image Edits
  const [editHistory, setEditHistory] = useState<string[]>([]);
  const [currentEditIndex, setCurrentEditIndex] = useState<number>(-1);
  const [editPrompt, setEditPrompt] = useState<string>('');

  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hasApiKey, setHasApiKey] = useState<boolean>(false);
  const [quality, setQuality] = useState<ImageQuality>('Pro');
  const [angle, setAngle] = useState<VehicleAngle>('Side Profile');
  const [loadingMessage, setLoadingMessage] = useState<string>("Jacking up the car...");
  const [showTutorial, setShowTutorial] = useState<boolean>(true);
  
  // Chat State
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [showChatHint, setShowChatHint] = useState<boolean>(false);

  // Computed Properties
  const currentImage = editHistory.length > 0 && currentEditIndex >= 0 ? editHistory[currentEditIndex] : null;

  useEffect(() => {
    checkApiKey();
  }, []);

  useEffect(() => {
    if (hasApiKey && !isChatOpen) {
      const timer = setTimeout(() => {
        setShowChatHint(true);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [hasApiKey, isChatOpen]);

  // Loading text rotation effect
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (appState === AppState.GENERATING) {
      const messages = [
        "Jacking up the car...",
        "Loosening nuts...",
        "Mounting new Wheels...",
        "Polishing the chrome...",
        "Checking fitment..."
      ];
      let index = 0;
      setLoadingMessage(messages[0]);
      interval = setInterval(() => {
        index = (index + 1) % messages.length;
        setLoadingMessage(messages[index]);
      }, 1800);
    } else if (appState === AppState.GENERATING_STAGE_2) {
      const messages = [
        "Fitting tyres...", 
        "Balancing wheels...", 
        "Inflating to 2.2 bar...",
        "Checking tread depth...",
        "Applying tyre shine..."
      ];
      let index = 0;
      setLoadingMessage(messages[0]);
      interval = setInterval(() => {
        index = (index + 1) % messages.length;
        setLoadingMessage(messages[index]);
      }, 1800);
    } else if (appState === AppState.EDITING) {
        const messages = [
          "Touching up paint...", 
          "Adjusting lighting...", 
          "Polishing rims...", 
          "Applying expert touches...",
          "Reviewing fitment..."
        ];
        let index = 0;
        setLoadingMessage(messages[0]);
        interval = setInterval(() => {
          index = (index + 1) % messages.length;
          setLoadingMessage(messages[index]);
        }, 1800);
      }
    return () => clearInterval(interval);
  }, [appState]);

  const checkApiKey = async () => {
    if (window.aistudio && window.aistudio.hasSelectedApiKey) {
      const hasKey = await window.aistudio.hasSelectedApiKey();
      setHasApiKey(hasKey);
    } else {
      // If AI Studio is not present (local dev), we assume env var is set or handled elsewhere
      setHasApiKey(true);
    }
  };

  const handleSelectKey = async () => {
    if (window.aistudio && window.aistudio.openSelectKey) {
      await window.aistudio.openSelectKey();
      await checkApiKey();
    }
  };

  const handleGenerate = async () => {
    if (!vehicleImage || !rimImage) return;

    if (window.aistudio) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        if (!hasKey) {
            await handleSelectKey();
            const reCheck = await window.aistudio.hasSelectedApiKey();
            if(!reCheck) return;
        }
    }

    setAppState(AppState.GENERATING);
    setErrorMessage(null);
    setEditHistory([]); // Clear history
    setCurrentEditIndex(-1);

    try {
      const resultUrl = await generateVehicleImage(vehicleImage, rimImage, quality, angle);
      setEditHistory([resultUrl]);
      setCurrentEditIndex(0);
      setAppState(AppState.SUCCESS);
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error.message || "Failed to generate image. Please try again.");
      setAppState(AppState.ERROR);
      
       if (error.message?.includes("Requested entity was not found") || error.message?.includes("404")) {
           setHasApiKey(false);
       }
    }
  };

  const handleGenerateTyre = async () => {
    if (!currentImage || !tyreImage) return;

    setAppState(AppState.GENERATING_STAGE_2);
    setErrorMessage(null);

    try {
      const base64 = currentImage.split(',')[1];
      const resultUrl = await generateTyreFitment(base64, tyreImage, quality);
      
      const newHistory = [...editHistory.slice(0, currentEditIndex + 1), resultUrl];
      setEditHistory(newHistory);
      setCurrentEditIndex(newHistory.length - 1);
      
      setAppState(AppState.SUCCESS);
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error.message || "Failed to fit tyres. Please try again.");
      setAppState(AppState.SUCCESS);
    }
  };

  const handleEditImage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!currentImage || !editPrompt.trim()) return;

    setAppState(AppState.EDITING);
    setErrorMessage(null);

    try {
      const resultUrl = await editVehicleImage(currentImage, editPrompt, quality);
      
      const newHistory = [...editHistory.slice(0, currentEditIndex + 1), resultUrl];
      setEditHistory(newHistory);
      setCurrentEditIndex(newHistory.length - 1);
      setEditPrompt('');
      
      setAppState(AppState.SUCCESS);
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error.message || "Failed to edit image. Please try again.");
      setAppState(AppState.SUCCESS);
    }
  };

  const handleUndo = () => {
    if (currentEditIndex > 0) {
        setCurrentEditIndex(prev => prev - 1);
    }
  };

  const handleRedo = () => {
    if (currentEditIndex < editHistory.length - 1) {
        setCurrentEditIndex(prev => prev + 1);
    }
  };

  const handleReset = () => {
    setVehicleImage(null);
    setRimImage(null);
    setTyreImage(null);
    setEditHistory([]);
    setCurrentEditIndex(-1);
    setAppState(AppState.IDLE);
  };

  const handleBackToSetup = () => {
    setAppState(AppState.IDLE);
    setEditHistory([]);
    setCurrentEditIndex(-1);
  };

  const handleDownload = async () => {
    if (!currentImage) return;

    try {
      // Create a canvas to composite the image and watermark
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Load the main image
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = currentImage;
      });

      // Set canvas size to match image
      canvas.width = img.width;
      canvas.height = img.height;

      // Draw main image
      ctx.drawImage(img, 0, 0);

      // --- Draw Watermark ---
      // Gradient background at bottom
      const gradientHeight = Math.min(120, canvas.height * 0.2);
      const gradient = ctx.createLinearGradient(0, canvas.height - gradientHeight, 0, canvas.height);
      gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
      gradient.addColorStop(0.4, "rgba(0, 0, 0, 0.8)");
      gradient.addColorStop(1, "rgba(0, 0, 0, 0.95)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, canvas.height - gradientHeight, canvas.width, gradientHeight);

      // Load Logo
      const logoUrl = "https://www.gptyresandmags.co.za/cdn/shop/files/GP_TYRES_LOGO_TP.png?v=1635359818&width=195";
      const logo = new Image();
      logo.crossOrigin = "anonymous";
      
      // Try to load logo, but don't fail download if it fails
      try {
          await new Promise((resolve, reject) => {
              logo.onload = resolve;
              logo.onerror = reject;
              logo.src = logoUrl;
          });

          // Draw Logo (Bottom Left)
          const logoHeight = Math.min(40, canvas.height * 0.08);
          const logoWidth = logo.width * (logoHeight / logo.height);
          const padding = Math.min(20, canvas.width * 0.03);
          const logoX = padding;
          const logoY = canvas.height - padding - logoHeight;
          
          ctx.globalAlpha = 0.9;
          ctx.drawImage(logo, logoX, logoY, logoWidth, logoHeight);
          ctx.globalAlpha = 1.0;

          // Draw Divider Line
          const dividerX = logoX + logoWidth + padding;
          const dividerHeight = logoHeight * 0.8;
          const dividerY = logoY + (logoHeight - dividerHeight) / 2;
          
          ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
          ctx.fillRect(dividerX, dividerY, 1, dividerHeight);

          // Draw Text
          const textX = dividerX + padding;
          const textYStart = logoY + 10;
          
          // Font sizes relative to canvas
          const titleSize = Math.max(10, Math.floor(canvas.height * 0.018));
          const bodySize = Math.max(8, Math.floor(canvas.height * 0.014));

          ctx.font = `bold ${titleSize}px sans-serif`;
          ctx.fillStyle = "#D32F2F";
          ctx.fillText("IMPORTANT FITMENT NOTICE", textX, textYStart);

          ctx.font = `${bodySize}px sans-serif`;
          ctx.fillStyle = "#cccccc";
          ctx.fillText("Visual representation only. Please chat with us to confirm", textX, textYStart + titleSize + 4);
          ctx.fillText("bolt pattern (PCD) and Offset fitment for your vehicle.", textX, textYStart + titleSize + bodySize + 8);

      } catch (e) {
          console.warn("Failed to load logo for watermark", e);
      }

      // Trigger Download
      const link = document.createElement('a');
      link.download = 'gp_virtual_garage_fitment.png';
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

    } catch (error) {
      console.error("Download failed", error);
      // Fallback to simple download
      const link = document.createElement('a');
      link.href = currentImage;
      link.download = 'gp_virtual_garage_fitment.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleHomeClick = () => {
    if (vehicleImage || rimImage || editHistory.length > 0) {
        if (window.confirm("Return to Home? All current progress will be lost.")) {
            handleReset();
        }
    } else {
        handleReset();
    }
  };

  const whatsappMessage = encodeURIComponent("Hi GP Tyres, I want the fitment I visualized. Do you have stock?");

  return (
    <div className="min-h-screen bg-[#121212] text-white selection:bg-[#D32F2F] selection:text-white flex flex-col overflow-x-hidden">
      <OnboardingOverlay isOpen={showTutorial} onClose={() => setShowTutorial(false)} />
      
      {/* Header */}
      <header className="fixed top-0 w-full z-50 bg-[#121212]/90 backdrop-blur-md border-b border-[#333]">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <button 
            onClick={handleHomeClick}
            className="flex items-center gap-4 hover:opacity-80 transition-opacity focus:outline-none"
            title="Return to Home"
            type="button"
          >
            <img 
              src="https://www.gptyresandmags.co.za/cdn/shop/files/GP_TYRES_LOGO_TP.png?v=1635359818&width=195" 
              alt="GP Tyres & Mags" 
              className="h-10 w-auto object-contain"
            />
            <div className="h-8 w-px bg-[#333] hidden sm:block"></div>
            <span className="text-[#D32F2F] text-[10px] font-bold tracking-[0.2em] leading-none hidden sm:block">VIRTUAL GARAGE</span>
          </button>
          <div className="flex items-center gap-4">
             <button 
                onClick={() => setShowTutorial(true)}
                className="w-8 h-8 flex items-center justify-center rounded-full border border-gray-600 text-gray-400 hover:text-white hover:border-white transition-all text-sm font-bold"
                title="Help & Instructions"
             >
                ?
             </button>
             {!hasApiKey && (
                <button 
                   onClick={handleSelectKey}
                   className="text-xs uppercase tracking-widest text-[#D32F2F] border border-[#D32F2F] px-3 py-1 hover:bg-[#D32F2F] hover:text-white transition-colors"
                >
                   Connect API Key
                </button>
             )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow pt-24 pb-12 px-4 max-w-4xl mx-auto w-full">
        
        {/* Intro */}
        <div className="text-center mb-10">
          <h2 className="text-3xl md:text-5xl font-bold mb-4 tracking-tight">WHEEL & TYRE <span className="text-[#D32F2F]">VISUALIZER</span></h2>
          <p className="text-gray-400 max-w-lg mx-auto">The ultimate try-before-you-buy experience by GP Tyres & Mags.</p>
        </div>

        {/* API Key Gate */}
        {!hasApiKey && (
          <div className="mb-10 p-8 border border-[#333] bg-[#1a1a1a] text-center rounded-sm animate-fade-in">
            <p className="text-gray-300 mb-6">To access the Pro Imaging engine, you must connect a valid Google GenAI API key.</p>
            <div className="flex flex-col items-center gap-4">
                <Button onClick={handleSelectKey} className="max-w-xs">
                    Select API Key
                </Button>
                <a 
                    href="https://ai.google.dev/gemini-api/docs/billing" 
                    target="_blank" 
                    rel="noreferrer"
                    className="text-xs text-gray-500 hover:text-gray-300 underline decoration-gray-700"
                >
                    Learn about billing & keys
                </a>
            </div>
          </div>
        )}

        {/* Workspace */}
        {hasApiKey && (
          <div className="space-y-8 animate-fade-in">
            {/* Input & Configuration Phase */}
            {(appState === AppState.IDLE || appState === AppState.ERROR) && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Vehicle Upload */}
                  <ImageUpload 
                    id="vehicle-upload"
                    label="1. Snap Vehicle" 
                    fileData={vehicleImage} 
                    onFileSelect={setVehicleImage}
                    onClear={() => setVehicleImage(null)}
                  />

                  {/* Rim Upload */}
                  <ImageUpload 
                    id="rim-upload"
                    label="2. Upload Rim" 
                    fileData={rimImage} 
                    onFileSelect={setRimImage}
                    onClear={() => setRimImage(null)}
                  />
                </div>

                {/* Configurations */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                    {/* Perspective Selector */}
                    <div>
                        <label className="block text-gray-400 text-sm font-bold tracking-wider uppercase mb-3">
                            3. Select Vehicle Angle
                        </label>
                        <SpotlightCard className="p-6 h-full">
                            <div className="flex flex-col justify-between h-full">
                                <div className="grid grid-cols-3 gap-2 w-full">
                                     {(['Side Profile', 'Front 3/4', 'Rear 3/4'] as VehicleAngle[]).map((a) => (
                                        <button
                                            key={a}
                                            onClick={() => setAngle(a)}
                                            className={`
                                              py-3 px-1 rounded-sm text-[10px] sm:text-xs font-bold uppercase tracking-wider border transition-all duration-200 z-10
                                              ${angle === a
                                                ? 'bg-[#D32F2F] text-white border-[#D32F2F] shadow-[0_0_10px_rgba(211,47,47,0.3)]' 
                                                : 'bg-transparent text-gray-500 border-[#333] hover:border-gray-500 hover:text-gray-300'
                                              }
                                            `}
                                        >
                                            {a}
                                        </button>
                                     ))}
                                </div>
                                <p className="text-[10px] text-gray-600 mt-4 text-center">
                                    Helps the AI match the rim perspective to your photo.
                                </p>
                            </div>
                        </SpotlightCard>
                    </div>

                    {/* Quality Selector */}
                    <div>
                        <label className="block text-gray-400 text-sm font-bold tracking-wider uppercase mb-3">
                            4. Select Processing Model
                        </label>
                        <SpotlightCard className="p-6 h-full">
                             <div className="flex flex-col justify-between h-full">
                                <div className="grid grid-cols-3 gap-3 w-full">
                                    {(['Nano', 'Flash', 'Pro'] as ImageQuality[]).map((q) => (
                                    <button
                                        key={q}
                                        onClick={() => setQuality(q)}
                                        className={`
                                        py-2 px-2 rounded-sm text-sm font-bold uppercase tracking-wider border transition-all duration-200 h-[42px] flex flex-col items-center justify-center z-10
                                        ${quality === q 
                                            ? 'bg-[#D32F2F] text-white border-[#D32F2F] shadow-[0_0_10px_rgba(211,47,47,0.3)]' 
                                            : 'bg-transparent text-gray-500 border-[#333] hover:border-gray-500 hover:text-gray-300'
                                        }
                                        `}
                                    >
                                        <span>{q}</span>
                                    </button>
                                    ))}
                                </div>
                                <p className="text-[10px] text-gray-600 mt-4 text-center">
                                    Select the AI model for image processing. Pro offers the highest quality.
                                </p>
                            </div>
                        </SpotlightCard>
                    </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col items-center justify-center pt-8">
                    {errorMessage && (
                        <div className="w-full bg-red-900/20 border border-red-900/50 text-red-200 p-4 mb-6 text-sm text-center flex flex-col items-center gap-4">
                        <p>{errorMessage}</p>
                        </div>
                    )}

                    <div className="w-full text-center">
                        <Button 
                            onClick={handleGenerate} 
                            disabled={!vehicleImage || !rimImage}
                            className="md:max-w-sm text-lg shadow-[0_0_30px_rgba(211,47,47,0.3)]"
                        >
                            VISUALIZE FITMENT
                        </Button>
                        <p className="text-gray-500 text-[10px] uppercase mt-3 tracking-wider">
                            Powered by Local AI Solutions & GP Tyres & Mags • Mode: {quality}
                        </p>
                    </div>
                </div>
              </>
            )}

            {/* Loading Phase */}
            {(appState === AppState.GENERATING || appState === AppState.GENERATING_STAGE_2 || appState === AppState.EDITING) && (
                <LoadingDisplay message={loadingMessage} />
            )}

            {/* Result Phase */}
            {appState === AppState.SUCCESS && currentImage && (
               <div className="space-y-8 animate-fade-in-up">
                  <div className="relative group">
                    <div className="absolute -inset-1 bg-gradient-to-r from-[#D32F2F] to-[#121212] opacity-30 blur-lg group-hover:opacity-50 transition duration-1000"></div>
                    <div className="relative bg-[#0a0a0a] border border-[#333] p-1 shadow-2xl overflow-hidden">
                      <div className="animate-wipe-reveal relative w-full h-full">
                        <img 
                          src={currentImage} 
                          alt="Generated Fitment" 
                          className="w-full h-auto block"
                        />
                        {/* Dynamic Spotlight Edge */}
                        <div className="absolute inset-y-0 w-32 -ml-16 bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-12 animate-wipe-edge pointer-events-none mix-blend-overlay"></div>
                        
                        {/* Watermark Overlay */}
                        <div className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-black/95 via-black/80 to-transparent pt-12 pb-4 px-4 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
                          <div className="flex items-center gap-4">
                             <img 
                               src="https://www.gptyresandmags.co.za/cdn/shop/files/GP_TYRES_LOGO_TP.png?v=1635359818&width=195" 
                               alt="GP Tyres" 
                               className="h-8 w-auto object-contain opacity-90"
                             />
                             <div className="h-8 w-px bg-white/20 hidden sm:block"></div>
                             <div className="text-[10px] leading-tight text-gray-300 max-w-md font-sans">
                                <strong className="text-[#D32F2F] block uppercase tracking-wider mb-0.5">IMPORTANT FITMENT NOTICE</strong>
                                Visual representation only. Please chat with us to confirm bolt pattern (PCD) and Offset fitment for your vehicle.
                             </div>
                          </div>

                           {/* History Controls */}
                            {(editHistory.length > 1) && (
                                <div className="flex gap-1 self-end sm:self-auto">
                                    <button 
                                        onClick={handleUndo} 
                                        disabled={currentEditIndex <= 0}
                                        className="p-1.5 bg-black/50 border border-[#333] text-white hover:bg-[#D32F2F] disabled:opacity-30 disabled:hover:bg-black/50 transition-colors rounded"
                                        title="Undo"
                                    >
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
                                    </button>
                                    <span className="px-2 py-1 bg-black/50 border border-[#333] text-[10px] text-white font-mono flex items-center">
                                        {currentEditIndex + 1} / {editHistory.length}
                                    </span>
                                    <button 
                                        onClick={handleRedo} 
                                        disabled={currentEditIndex >= editHistory.length - 1}
                                        className="p-1.5 bg-black/50 border border-[#333] text-white hover:bg-[#D32F2F] disabled:opacity-30 disabled:hover:bg-black/50 transition-colors rounded"
                                        title="Redo"
                                    >
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6" /></svg>
                                    </button>
                                </div>
                            )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Stage 2: Tyre Fitment Module */}
                  <div className="bg-[#1a1a1a] border border-[#333] p-6 rounded-sm shadow-xl animate-fade-in-up">
                      <div className="flex items-center justify-between mb-6 border-b border-[#333] pb-4">
                          <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-[#D32F2F] flex items-center justify-center font-bold text-white text-sm shadow-[0_0_10px_rgba(211,47,47,0.3)]">2</div>
                              <h3 className="text-lg font-bold text-white uppercase tracking-wide">Stage 2: Tyre Fitment</h3>
                          </div>
                          <span className="text-[10px] text-gray-500 uppercase tracking-widest hidden sm:block">OPTIONAL STEP</span>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                          {/* Left: Upload */}
                          <div className="flex flex-col">
                              <ImageUpload 
                                id="tyre-upload"
                                label="Upload Tyre Design" 
                                fileData={tyreImage} 
                                onFileSelect={setTyreImage}
                                onClear={() => setTyreImage(null)}
                              />
                              {/* Spacer/Caption matching button spacing */}
                              <div className="mt-4 h-[52px] flex items-center justify-center border border-transparent">
                                <p className="text-[10px] text-gray-600 text-center uppercase tracking-widest">
                                    Sidewall or Tread Pattern
                                </p>
                              </div>
                          </div>

                          {/* Right: Info & Action */}
                          <div className="flex flex-col">
                              {/* Header Label to match ImageUpload Header */}
                              <div className="mb-2 flex justify-between items-end">
                                   <label className="text-gray-400 text-sm font-bold tracking-wider uppercase">Ai Analysis</label>
                              </div>

                              {/* Info Box - Enforce aspect-video to match left side */}
                              <div className="w-full aspect-video bg-[#121212]/50 border border-[#333] border-dashed p-5 rounded-sm flex flex-col justify-center items-center text-center group hover:border-[#D32F2F]/30 transition-colors">
                                   <div className="w-12 h-12 rounded-full bg-[#1a1a1a] border border-[#333] flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                                       <svg className="w-6 h-6 text-gray-500 group-hover:text-[#D32F2F]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                         <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                                       </svg>
                                   </div>
                                   <h4 className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">Custom Rubber</h4>
                                   <p className="text-[10px] text-gray-500 max-w-[200px] leading-relaxed">
                                       The AI will realistically stretch and light the tyre to fit the new rim diameter.
                                   </p>
                              </div>
                              
                              <div className="mt-4">
                                <Button 
                                    onClick={handleGenerateTyre} 
                                    disabled={!tyreImage}
                                    className="h-[52px] shadow-lg w-full"
                                    variant="primary"
                                >
                                    FIT THESE TYRES
                                </Button>
                              </div>
                          </div>
                      </div>
                  </div>

                  {/* Safety Disclaimer */}
                  <div className="bg-[#D32F2F]/10 border border-[#D32F2F]/30 p-3 rounded-sm flex items-start gap-3">
                    <svg className="w-5 h-5 text-[#D32F2F] flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <p className="text-gray-300 text-xs leading-relaxed">
                      <strong className="text-white block mb-0.5">IMPORTANT FITMENT NOTICE</strong>
                      Visual representation only. Please chat with us to confirm bolt pattern (PCD) and Offset fitment for your vehicle.
                    </p>
                  </div>

                  {/* Magic Editor Module */}
                  <div className="relative group">
                     {/* Border Gradient */}
                     <div className="absolute -inset-0.5 bg-gradient-to-r from-gray-700 to-[#D32F2F] rounded-lg opacity-30 group-hover:opacity-60 transition duration-500 blur"></div>
                     <div className="relative bg-[#1a1a1a] p-4 rounded-lg border border-[#333]">
                        <div className="flex items-center gap-2 mb-3">
                             <svg className="w-5 h-5 text-[#D32F2F]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                             <h3 className="text-sm font-bold text-white uppercase tracking-wider">Magic Editor</h3>
                             <div className="group/tooltip relative ml-1">
                                <span className="text-gray-500 cursor-help text-xs border border-gray-600 rounded-full w-4 h-4 flex items-center justify-center">?</span>
                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-black border border-[#333] text-[10px] text-gray-300 rounded shadow-xl hidden group-hover/tooltip:block z-10">
                                    Describe changes like "Make rims darker", "Add motion blur", or "Change caliper color".
                                </div>
                             </div>
                        </div>
                        <form onSubmit={handleEditImage} className="flex gap-2">
                             <input 
                                type="text" 
                                value={editPrompt}
                                onChange={(e) => setEditPrompt(e.target.value)}
                                placeholder="Describe an edit (e.g., 'Make the rims satin black')"
                                className="flex-1 bg-[#0a0a0a] border border-[#333] text-white text-sm px-4 py-3 rounded-md focus:border-[#D32F2F] focus:outline-none transition-colors"
                             />
                             <button 
                                type="submit" 
                                disabled={!editPrompt.trim()}
                                className="bg-[#333] hover:bg-[#D32F2F] disabled:opacity-50 disabled:hover:bg-[#333] text-white px-4 py-2 rounded-md transition-colors"
                             >
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                             </button>
                        </form>
                     </div>
                  </div>

                  {errorMessage && (
                    <div className="text-red-400 text-sm text-center bg-red-900/10 p-2 border border-red-900/30 rounded">
                        {errorMessage}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                    <Button 
                        variant="whatsapp" 
                        className="md:col-span-2" 
                        onClick={() => window.open(`https://wa.me/27788825688?text=${whatsappMessage}`, '_blank')}
                    >
                       GET PRICE & FITMENT CHECK
                    </Button>
                    <Button variant="secondary" onClick={handleBackToSetup}>
                      ADJUST SETUP
                    </Button>
                    <Button variant="secondary" onClick={handleDownload}>
                      DOWNLOAD IMAGE
                    </Button>
                    <Button variant="secondary" onClick={handleReset} className="md:col-span-2">
                      START OVER (CLEAR ALL)
                    </Button>
                  </div>
               </div>
            )}
          </div>
        )}
      </main>

      {/* Floating Chat Trigger & Chat Interface */}
      {hasApiKey && (
        <>
            {/* Chat Hint Popup */}
            {!isChatOpen && showChatHint && (
                <div className="fixed bottom-24 right-6 z-[89] w-64 animate-fade-in-up origin-bottom-right">
                    <div className="bg-[#1a1a1a] border border-[#D32F2F] p-4 rounded-lg shadow-[0_0_20px_rgba(0,0,0,0.5)] relative">
                        <button 
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowChatHint(false);
                            }}
                            className="absolute top-2 right-2 text-gray-500 hover:text-white transition-colors"
                        >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                        <p className="text-white text-sm font-bold mb-1">Unsure about fitment?</p>
                        <p className="text-gray-400 text-xs">Chat with our AI Expert to verify correct PCD & Offset before you buy!</p>
                        {/* Arrow pointing down */}
                        <div className="absolute -bottom-2 right-6 w-4 h-4 bg-[#1a1a1a] border-b border-r border-[#D32F2F] transform rotate-45"></div>
                    </div>
                </div>
            )}

            {/* FAB Trigger - Only show when chat is closed */}
            {!isChatOpen && (
                <button
                    onClick={() => {
                        setIsChatOpen(true);
                        setShowChatHint(false);
                    }}
                    className="fixed bottom-6 right-6 z-[90] w-14 h-14 bg-[#D32F2F] hover:bg-[#B71C1C] text-white rounded-full shadow-[0_0_20px_rgba(211,47,47,0.4)] flex items-center justify-center transition-all duration-300 hover:scale-110 group border border-white/10"
                    title="Ask about Fitment"
                >
                    <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                    </svg>
                    {/* Badge */}
                    <span className="absolute -top-1 -right-1 flex h-4 w-4">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-4 w-4 bg-green-500"></span>
                    </span>
                </button>
            )}

            {/* Chat Window */}
            <ChatBot 
                isOpen={isChatOpen} 
                onClose={() => setIsChatOpen(false)}
                onMinimize={() => setIsChatOpen(false)} 
            />
        </>
      )}

      {/* Footer */}
      <footer className="py-8 text-center text-gray-600 text-[10px] uppercase tracking-widest border-t border-[#222] bg-[#0a0a0a]">
        <div className="max-w-4xl mx-auto px-4">
            <p className="mb-2 text-gray-500">Note: Visual representation only. Our team will verify PCD/Offset compatibility.</p>
            <p>&copy; {new Date().getFullYear()} GP Tyres & Mags. Powered by Local AI Solutions & GP Tyres & Mags</p>
        </div>
      </footer>
    </div>
  );
};

export default App;