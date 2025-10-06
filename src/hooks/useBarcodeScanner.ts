import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";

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
    if (isScanning || !hasCamera) return;

    try {
      const scanner = new Html5Qrcode(elementId);
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
        },
        (decodedText, decodedResult) => {
          onScan(decodedText, decodedResult.result.format?.formatName || "Unknown");
          // Vibrate on successful scan (if supported)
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
