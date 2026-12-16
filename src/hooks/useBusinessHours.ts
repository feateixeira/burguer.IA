import { useState, useEffect } from "react";
import { loadBusinessHours } from "@/lib/businessHoursData";
import { getTodayStatus } from "@/utils/businessHours";

interface UseBusinessHoursResult {
  isOpen: boolean;
  nextOpenAt: Date | null;
  nextCloseAt: Date | null;
  loading: boolean;
  error: Error | null;
}

export function useBusinessHours(
  establishmentId: string | null
): UseBusinessHoursResult {
  const [isOpen, setIsOpen] = useState(false);
  const [nextOpenAt, setNextOpenAt] = useState<Date | null>(null);
  const [nextCloseAt, setNextCloseAt] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!establishmentId) {
      setLoading(false);
      return;
    }

    const loadAndCalculate = async () => {
      try {
        setLoading(true);
        setError(null);

        const { timezone, weekly, overrides } = await loadBusinessHours(establishmentId);
        if (!timezone) {
          // Se não há configuração, considerar sempre aberto
          setIsOpen(true);
          setNextOpenAt(null);
          setNextCloseAt(null);
          return;
        }

        const status = getTodayStatus(new Date(), timezone, weekly, overrides);
        setIsOpen(status.isOpen);
        setNextOpenAt(status.nextOpenAt || null);
        setNextCloseAt(status.nextCloseAt || null);
      } catch (err) {
        console.error("Error loading business hours:", err);
        setError(err as Error);
        // Em caso de erro, considerar aberto por padrão
        setIsOpen(true);
      } finally {
        setLoading(false);
      }
    };

    loadAndCalculate();

    // Revalidar a cada 5 minutos
    const interval = setInterval(loadAndCalculate, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [establishmentId]);

  return {
    isOpen,
    nextOpenAt,
    nextCloseAt,
    loading,
    error,
  };
}

