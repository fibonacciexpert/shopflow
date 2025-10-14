import { useEffect, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";

interface UsBarcodeScannerProps {
  onScan: (decodedText: string, format: string) => void;
  onError?: (error: string) => void;
}

export const useBarcodeScanner = ({ onScan, onError }: UsBarcodeScannerProps) => {
  const [isScanning, setIsScanning] = useState(false);
  const [hasCamera, setHasCamera] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    // Check if camera is available
    Html5Qrcode.getCameras()
      .then((cameras) => {
        setHasCamera(cameras.length > 0);
      })
      .catch((err) => {
        console.error("Camera check failed:", err);
        setHasCamera(false);
      });
  }, []);

  const startScanning = async (elementId: string) => {
    if (isScanning) return;

    // Re-check cameras before starting to avoid race condition
    if (!hasCamera) {
      try {
        const cameras = await Html5Qrcode.getCameras();
        if (cameras.length === 0) {
          onError?.("No camera detected. Please check camera permissions.");
          return;
        }
        setHasCamera(true);
      } catch (err) {
        console.error("Camera access error:", err);
        onError?.("Camera access denied. Please enable camera permissions.");
        return;
      }
    }

    try {
      const scanner = new Html5Qrcode(elementId);
      scannerRef.current = scanner;

      await scanner.start(
        { 
          facingMode: "environment",
          aspectRatio: 1.777778, // 16:9 ratio
        },
        {
          fps: 30, // Increased from 10 for better performance
          qrbox: (viewfinderWidth, viewfinderHeight) => {
            // Responsive scan box (60% of viewport)
            const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
            const qrboxSize = Math.floor(minEdge * 0.6);
            return {
              width: qrboxSize,
              height: qrboxSize
            };
          },
        },
        (decodedText, decodedResult) => {
          // Stop scanner immediately after successful scan
          stopScanning();
          
          onScan(decodedText, decodedResult.result.format?.formatName || "Unknown");
          
          // Vibrate once (not continuously)
          if (navigator.vibrate) {
            navigator.vibrate(200);
          }
        },
        (errorMessage) => {
          // Ignore common scanning errors (no QR code found)
          if (!errorMessage.includes("No MultiFormat Readers were able")) {
            console.warn("Scan error:", errorMessage);
          }
        }
      );

      setIsScanning(true);
    } catch (err) {
      console.error("Failed to start scanner:", err);
      onError?.("Failed to start camera. Please check permissions.");
      setIsScanning(false);
    }
  };

  const stopScanning = async () => {
    if (!scannerRef.current || !isScanning) return;

    try {
      await scannerRef.current.stop();
      scannerRef.current = null;
      setIsScanning(false);
    } catch (err) {
      console.error("Failed to stop scanner:", err);
    }
  };

  const toggleFlashlight = async () => {
    // Flashlight support is limited and device-dependent
    // For now, we'll keep this as a placeholder
    console.log("Flashlight toggle requested");
  };

  return {
    isScanning,
    hasCamera,
    startScanning,
    stopScanning,
    toggleFlashlight,
  };
};
