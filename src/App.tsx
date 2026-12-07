import React, { useRef, useState, useEffect } from 'react';
import { QRCodeCanvas } from 'qrcode.react'; 
import './App.css'; 

type Step = 'START' | 'SELECT_FRAME' | 'CAPTURE' | 'QR_SHARE'; 

const FourCutBooth: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [step, setStep] = useState<Step>('START');
  const [photos, setPhotos] = useState<string[]>([]);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [selectedFrame, setSelectedFrame] = useState<string>('/frame-a.png');

  // 타이머 및 촬영 상태
  const [isShooting, setIsShooting] = useState(false); 
  const [countdown, setCountdown] = useState<number | null>(null); 
  const shootingRef = useRef(false);

  // QR 코드 및 업로드 상태 관리
  const [finalImageUrl, setFinalImageUrl] = useState<string>(''); 
  const [uploadedUrl, setUploadedUrl] = useState<string>(''); 
  const [isUploading, setIsUploading] = useState(false); 

  const frameOptions = [
    { id: '/frame-a.png', preview: '/frame-a.png', name: '프레임1' },
    { id: '/frame-b.png', preview: '/frame-b.png', name: '프레임2' },
    { id: '/frame-c.png', preview: '/frame-c.png', name: '프레임3' },
    { id: '/frame-d.png', preview: '/frame-d.png', name: '프레임4' },
  ];

  useEffect(() => {
    if (step === 'CAPTURE') {
      const startVideo = async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 1280, height: 720, facingMode: "user" },
          });
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            setIsCameraReady(true);
          }
        } catch (err) {
          console.error("웹캠 권한을 허용해주세요.", err);
        }
      };
      startVideo();
    }
  }, [step]);

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) return;
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    context.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    
    setPhotos((prev) => {
      if (prev.length >= 4) return prev;
      return [...prev, canvas.toDataURL('image/png')];
    });
  };

  const startAutoCapture = async () => {
    setIsShooting(true);
    shootingRef.current = true; 

    for (let i = 0; i < 4; i++) {
      if (!shootingRef.current) break; 
      
      setCountdown(3);
      await new Promise((resolve) => setTimeout(resolve, 1000)); 
      
      if (!shootingRef.current) break;
      setCountdown(2);
      await new Promise((resolve) => setTimeout(resolve, 1000)); 
      
      if (!shootingRef.current) break;
      setCountdown(1);
      await new Promise((resolve) => setTimeout(resolve, 1000)); 
      
      if (!shootingRef.current) break;
      setCountdown(0);
      capturePhoto(); 
      
      await new Promise((resolve) => setTimeout(resolve, 1000)); 
    }

    if (shootingRef.current) {
      setIsShooting(false);
      setCountdown(null);
      shootingRef.current = false;
    }
  };

  const generateFinalImage = async () => {
    if (photos.length < 4) return;
    const finalCanvas = document.createElement('canvas');
    const context = finalCanvas.getContext('2d');
    if (!context) return;
    finalCanvas.width = 600;
    finalCanvas.height = 1800;
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, finalCanvas.width, finalCanvas.height);

    const loadImage = (src: string) => new Promise<HTMLImageElement>((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = src;
    });

    for (let i = 0; i < photos.length; i++) {
      const img = await loadImage(photos[i]);
      const sx = (img.width - 960) / 2;

      // 🌟 [수정 완료] 개별 사진을 거울 모드(좌우 반전)로 합성하기 위한 변환 로직
      context.save(); 
      
      const dx = 60; 
      const dy = 60 + (i * 400); 
      const dWidth = 480; 
      const dHeight = 360; 
      
      // 그릴 위치의 중심으로 좌표축 이동 후 반전
      context.translate(dx + dWidth / 2, dy + dHeight / 2); 
      context.scale(-1, 1); 
      
      // 중심점 기준 대칭 이미지 드로잉
      context.drawImage(img, sx, 0, 960, 720, -dWidth / 2, -dHeight / 2, dWidth, dHeight);
      
      context.restore(); 
    }

    try {
      const frameImg = await loadImage(selectedFrame);
      context.drawImage(frameImg, 0, 0, 600, 1800);
    } catch (e) { console.error(e); }

    setFinalImageUrl(finalCanvas.toDataURL('image/png'));
    setStep('QR_SHARE');
  };

  useEffect(() => {
    if (photos.length === 4 && !isShooting && step === 'CAPTURE') {
      const timer = setTimeout(() => {
        generateFinalImage();
      }, 0);
      return () => clearTimeout(timer);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photos.length, isShooting, step]);

  const uploadImageAndGetQR = async () => {
    if (!finalImageUrl) return;
    setIsUploading(true);

    try {
      const base64Data = finalImageUrl.split(',')[1]; 
      
      // 🚨 발급받으신 ImgBB API 키를 아래 변수에 따옴표 유지한 채 넣어주세요! 🚨
      const apiKey = import.meta.env.VITE_IMGBB_API_KEY;

      const formData = new FormData();
      formData.append('image', base64Data);

      const response = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      if (data.success) {
        setUploadedUrl(data.data.url); 
      } else {
        alert("업로드에 실패했습니다. 원인: " + (data.error?.message || "알 수 없음"));
      }
    } catch (error) {
      console.error(error);
      alert("인터넷 연결을 확인해주세요.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleLocalDownload = () => {
    const link = document.createElement('a');
    link.href = finalImageUrl;
    link.download = `AI빅데이터_청춘_${Date.now()}.png`;
    link.click();
  };

  const resetBooth = () => {
    shootingRef.current = false; 
    setPhotos([]);
    setFinalImageUrl('');
    setUploadedUrl('');
    setIsShooting(false);
    setCountdown(null);
    setStep('START'); 
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 font-sans">
      
      {step === 'START' && (
        <div className="text-center animate-fade-in flex flex-col items-center justify-center w-full">
          <h2 className="text-2xl md:text-3xl font-extrabold text-gray-900 mb-6 tracking-widest drop-shadow-sm">
            대진대학교 AI빅데이터전공
          </h2>
          <div className="flex items-center justify-center gap-4 mb-16">
            <span className="text-6xl animate-bounce">📸</span>
            <h1 className="text-7xl md:text-8xl font-black tracking-tight title-y2k-style">
              작전명 청춘
            </h1>
          </div>
          <button
            onClick={() => setStep('SELECT_FRAME')}
            className="group relative px-20 py-8 bg-sky-400 hover:bg-sky-400 text-white text-4xl md:text-5xl font-black rounded-full shadow-[0_12px_0_0_#0369a1] hover:shadow-[0_6px_0_0_#0369a1] hover:translate-y-[6px] btn-y2k-hover flex items-center justify-center gap-4"
          >
            <span>사진 찍기 시작</span>
          </button>
          <p className="mt-16 text-gray-900 font-bold text-2xl ">
            화면을 터치해서 시작하세요
          </p>
        </div>
      )}

      {step === 'SELECT_FRAME' && (
        <div className="w-full max-w-6xl text-center animate-fade-in p-6">
          <h2 className="text-5xl font-black text-gray-800 mb-16">프레임을 골라주세요!</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-10">
            {frameOptions.map((frame) => (
              <button
                key={frame.id}
                onClick={() => {
                  setSelectedFrame(frame.id);
                  setStep('CAPTURE');
                }}
                className="group relative transition-all duration-300 hover:scale-105 hover:-translate-y-2 flex flex-col items-center w-full"
              >
                <img 
                  src={frame.preview} 
                  alt={frame.name} 
                  className="w-full h-auto object-contain rounded-lg drop-shadow-2xl mb-6 bg-white" 
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
                <span className="text-3xl font-extrabold text-gray-900">{frame.name}</span>
              </button>
            ))}
          </div>
          <button onClick={() => setStep('START')} className="mt-20 text-gray-600 font-bold underline text-2xl hover:text-sky-500 transition">이전으로</button>
        </div>
      )}

      {step === 'CAPTURE' && (
        <div className="flex flex-col animate-fade-in items-center">
            
            <div className="w-[1000px] h-[750px] bg-black rounded-3xl overflow-hidden shadow-2xl border-8 border-white relative">
              <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover transform scale-x-[-1]" />
              
              <div className="absolute top-8 left-8 bg-black/60 text-white px-8 py-3 rounded-full text-2xl font-bold z-10">
                {photos.length} / 4 촬영됨
              </div>

              {countdown !== null && countdown > 0 && (
                <div className="absolute inset-0 flex items-center justify-center z-20">
                  <span className="text-white text-[250px] font-black drop-shadow-[0_10px_20px_rgba(0,0,0,0.8)] animate-bounce">
                    {countdown}
                  </span>
                </div>
              )}

              {countdown === 0 && (
                <div className="absolute inset-0 bg-white z-30 animate-flash"></div>
              )}
            </div>
            
            <div className="flex gap-6 mt-10">
              {!isShooting && photos.length < 4 && (
                <button 
                  onClick={startAutoCapture}
                  disabled={!isCameraReady}
                  className="px-24 py-8 bg-sky-500 hover:bg-sky-600 text-white text-4xl font-black rounded-full shadow-[0_8px_0_0_#0369a1] hover:shadow-[0_4px_0_0_#0369a1] hover:translate-y-[4px] disabled:bg-gray-300 disabled:shadow-none transition-all"
                >
                   자동 촬영 시작 (4컷)
                </button>
              )}

              {isShooting && (
                <div className="px-24 py-8 bg-red-500 text-white text-4xl font-black rounded-full shadow-[0_8px_0_0_#991b1b] animate-pulse">
                   촬영 진행 중...
                </div>
              )}
            </div>

            <button onClick={resetBooth} className="mt-12 text-gray-500 font-bold underline text-xl hover:text-gray-800 transition">
              처음으로 돌아가기
            </button>
        </div>
      )}

      {step === 'QR_SHARE' && (
        <div className="flex gap-16 animate-fade-in items-center justify-center">
          
          <div className="w-[380px] p-4 bg-white rounded-2xl shadow-2xl">
            <img src={finalImageUrl} alt="완성본" className="w-full h-auto rounded border border-gray-200" />
          </div>

          <div className="flex flex-col gap-8 items-center bg-white p-12 rounded-3xl shadow-xl w-[450px]">
            <h2 className="text-4xl font-black text-gray-800 mb-4">사진이 완성되었어요!</h2>
            
            <div className="w-[250px] h-[250px] flex items-center justify-center bg-gray-50 border-4 border-dashed border-gray-300 rounded-2xl p-4">
              {uploadedUrl ? (
                <QRCodeCanvas value={uploadedUrl} size={200} />
              ) : isUploading ? (
                <span className="text-gray-500 font-bold text-xl animate-pulse">QR 코드 생성 중... ⏳</span>
              ) : (
                <button 
                  onClick={uploadImageAndGetQR}
                  className="px-6 py-4 bg-gray-800 text-white font-bold rounded-xl hover:bg-gray-900 transition"
                >
                  스마트폰으로 받기 (QR)
                </button>
              )}
            </div>
            
            {uploadedUrl && (
               <p className="text-green-600 font-bold -mt-4 text-lg">✨ QR 코드를 스캔하세요!</p>
            )}

            <div className="flex flex-col gap-4 w-full mt-4">
              <button 
                onClick={handleLocalDownload}
                className="w-full py-6 bg-sky-500 text-white text-2xl font-black rounded-2xl shadow-[0_6px_0_0_#0369a1] active:translate-y-[4px] active:shadow-none transition-all"
              >
                이 기기에 저장하기
              </button>

              <button 
                onClick={resetBooth} 
                className="w-full py-6 bg-gray-200 text-gray-700 text-2xl font-black rounded-2xl shadow-[0_6px_0_0_#d1d5db] active:translate-y-[4px] active:shadow-none transition-all mt-4"
              >
                처음으로 (다음 사람)
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default FourCutBooth;