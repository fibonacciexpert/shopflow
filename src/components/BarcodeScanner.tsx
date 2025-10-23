import { useEffect, useState } from "react";
import { X, Flashlight, Keyboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBarcodeScanner } from "@/hooks/useBarcodeScanner";
import { toast } from "sonner";

interface BarcodeScannerProps {
  onScan: (barcode: string) => void;
  onClose: () => void;
}

const BarcodeScanner = ({ onScan, onClose }: BarcodeScannerProps) => {
  const [manualEntry, setManualEntry] = useState(false);
  const [manualBarcode, setManualBarcode] = useState("");
  const [torchReady, setTorchReady] = useState(false);
  const scannerId = "barcode-scanner";

  const handleScan = (decodedText: string, format: string) => {
    console.log(`Scanned: ${decodedText} (${format})`);
    
    // Visual feedback
    toast.success("Barcode scanned!", { duration: 1000 });
    
    onScan(decodedText);
    
    // Close scanner dialog immediately
    onClose();
  };

  const handleError = (error: string) => {
    toast.error(error);
  };

  const { isScanning, hasCamera, torchOn, startScanning, stopScanning, toggleFlashlight } = 
    useBarcodeScanner({ onScan: handleScan, onError: handleError });

  useEffect(() => {
    let mounted = true;
    
    const initScanner = async () => {
      // Small delay to ensure DOM is ready and previous camera is released
      await new Promise(resolve => setTimeout(resolve, 300));
      
      if (mounted && !manualEntry && hasCamera) {
        startScanning(scannerId);
      }
    };
    
    initScanner();

    return () => {
      mounted = false;
      stopScanning();
    };
  }, [manualEntry, hasCamera]);

  // Mark torch as ready after scanner initializes
  useEffect(() => {
    if (isScanning) {
      setTimeout(() => setTorchReady(true), 1000);
    } else {
      setTorchReady(false);
    }
  }, [isScanning]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualBarcode.trim()) {
      onScan(manualBarcode.trim());
      setManualBarcode("");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between p-4 bg-gradient-to-b from-black/80 to-transparent">
        <h2 className="text-lg font-semibold text-white">Scan Barcode</h2>
        <div className="flex gap-2">
          {!manualEntry && (
            <>
              <Button
                size="icon"
                variant="ghost"
                onClick={toggleFlashlight}
                disabled={!torchReady}
                className={`text-white hover:bg-white/20 ${torchOn ? 'bg-white/30' : ''}`}
              >
                <Flashlight className={`h-5 w-5 ${torchOn ? 'fill-yellow-300' : ''}`} />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setManualEntry(true)}
                className="text-white hover:bg-white/20"
              >
                <Keyboard className="h-5 w-5" />
              </Button>
            </>
          )}
          <Button
            size="icon"
            variant="ghost"
            onClick={onClose}
            className="text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Scanner or Manual Entry */}
      {manualEntry ? (
        <div className="flex items-center justify-center h-full p-6">
          <form onSubmit={handleManualSubmit} className="w-full max-w-md space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-white">Enter Barcode</label>
              <Input
                value={manualBarcode}
                onChange={(e) => setManualBarcode(e.target.value)}
                placeholder="Type or paste barcode"
                className="bg-white/90"
                autoFocus
              />
            </div>
            <div className="flex gap-2">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setManualEntry(false)}
                className="flex-1"
              >
                Back to Camera
              </Button>
              <Button type="submit" className="flex-1">
                Submit
              </Button>
            </div>
          </form>
        </div>
      ) : (
        <>
          {!hasCamera && (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-white p-6">
                <p className="text-lg mb-4">No camera detected</p>
                <Button onClick={() => setManualEntry(true)}>
                  Enter Manually
                </Button>
              </div>
            </div>
          )}
          <div id={scannerId} className="w-full h-full" />
          
          {/* Instructions */}
          <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/80 to-transparent">
            <p className="text-center text-white text-sm">
              Position the barcode within the frame
            </p>
          </div>
        </>
      )}
    </div>
  );
};

export default BarcodeScanner;