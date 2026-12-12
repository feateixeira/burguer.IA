import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Search,
  Edit,
  Trash2,
  Eye,
  Package,
  Clock,
  DollarSign,
  Printer,
  XCircle,
  CheckCircle,
  CheckCircle2,
  Truck,
  SquarePen,
  Monitor,
  Calendar,
  CreditCard,
  AlertCircle,
  MoreVertical,
  CheckCircle2 as CheckCircleIcon,
} from "lucide-react";
import Sidebar from "@/components/Sidebar";
import { printNonFiscalReceipt, type NonFiscalReceiptData } from "@/utils/receiptPrinter";
import { resolveOrderItemDisplayName } from "@/utils/orderItemDisplay";
import { useSidebarWidth } from "@/hooks/useSidebarWidth";
import { useCashSession } from "@/hooks/useCashSession";
import { phoneMask } from "@/utils/phoneNormalizer";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  TooltipProvider,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChangePaymentMethodModal } from "@/components/orders/ChangePaymentMethodModal";
import {
  getPaymentMethodSiteConfirmLabel,
  isCardPaymentMethod,
  isPaymentMethodToConfirm,
  PAYMENT_METHOD_CARTAO,
  type OrderPaymentMethod,
} from "@/utils/paymentMethod";
import { Switch } from "@/components/ui/switch";
import {
  getAutoAcceptOrdersEnabled,
  setAutoAcceptOrdersEnabled,
} from "@/utils/orderAutoAcceptStorage";
import {
  getAutoAcceptProcessor,
  registerAutoAcceptProcessor,
} from "@/lib/orderActionsBridge";
import {
  checkAndRejectIfDuplicate,
  fetchOrderForAutoAccept,
} from "@/services/orderAutoAcceptService";
import {
  isPendingSiteOrderForAutoAccept,
} from "@/utils/orderSiteOrder";
import { isDeliveryOrder } from "@/utils/deliveryOrder";
import type { OrderDuplicateCandidate } from "@/utils/orderDuplicateDetection";
import { isFromNaBrasaSite as orderIsFromNaBrasaSite, isNaBrasaName, isSystemAdmin } from "@/lib/tenant";
import { OrderMessageButton } from "@/features/orders/messages/OrderMessageButton";
import { sendTemplateMessage, useMessageTemplates, useOrderMessageSummary } from "@/features/orders/messages/api";
import { printOrderReceipt, type ReceiptEstablishment } from "@/features/orders/printOrderReceipt";
import { formatCurrencyBR } from "@/features/orders/receiptText";
import type { Order } from "@/features/orders/types";
import { OrderSummary } from "@/features/orders/OrderSummary";
import { OrderDetailsContent } from "@/features/orders/OrderDetailsContent";


const Orders = () => {
  const handlePrintOrder = (order: Order) => printOrderReceipt(order, establishment as ReceiptEstablishment | null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const firstLoadRef = useRef(true);
  const isLoadingRef = useRef(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isViewDetailsDialogOpen, setIsViewDetailsDialogOpen] = useState(false);
  const [establishment, setEstablishment] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<string>("pending");
  const [isNaBrasa, setIsNaBrasa] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [orderToReject, setOrderToReject] = useState<string | null>(null);
  const [showAllDates, setShowAllDates] = useState(false);
  const [showPDV, setShowPDV] = useState(false);
  const [showSite, setShowSite] = useState(false);
  const [showDeliveries, setShowDeliveries] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>("");
  const [showNonFiscalModal, setShowNonFiscalModal] = useState(false);
  const [orderForNonFiscal, setOrderForNonFiscal] = useState<Order | null>(null);
  const [customerCpf, setCustomerCpf] = useState("");
  const [customerPhoneNonFiscal, setCustomerPhoneNonFiscal] = useState("");
  const [editPaymentMethod, setEditPaymentMethod] = useState<string>("");
  const [showDeliveryBoyDialog, setShowDeliveryBoyDialog] = useState(false);
  const [pendingOrderForAccept, setPendingOrderForAccept] = useState<Order | null>(null);
  const [deliveryBoys, setDeliveryBoys] = useState<any[]>([]);
  const [selectedDeliveryBoyId, setSelectedDeliveryBoyId] = useState<string>("");
  const [printAfterPaymentChangeOpen, setPrintAfterPaymentChangeOpen] = useState(false);
  const [pendingPrintAfterPaymentChange, setPendingPrintAfterPaymentChange] = useState<{
    orderId: string;
    newPaymentMethod: string;
    fallbackOrder: Order;
  } | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [orderForPaymentChange, setOrderForPaymentChange] = useState<Order | null>(null);
  const [savingPaymentMethod, setSavingPaymentMethod] = useState(false);
  const [showPaymentConfirmDialog, setShowPaymentConfirmDialog] = useState(false);
  const [pendingPaymentConfirmOrder, setPendingPaymentConfirmOrder] =
    useState<Order | null>(null);
  const [autoAcceptOrders, setAutoAcceptOrders] = useState(false);
  const navigate = useNavigate();
  const sidebarWidth = useSidebarWidth();
  const [isDesktop, setIsDesktop] = useState(false);
   
  // Verificar se o caixa está aberto
  const { hasOpenSession, loading: cashLoading } = useCashSession(establishment?.id || null);

  useEffect(() => {
    const checkDesktop = () => setIsDesktop(window.innerWidth >= 1024);
    checkDesktop();
    window.addEventListener('resize', checkDesktop);
    return () => window.removeEventListener('resize', checkDesktop);
  }, []);

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    if (!establishment?.id) return;

    // Resetar firstLoadRef quando o establishment mudar
    firstLoadRef.current = true;
    setLoading(true);
    loadOrders();

    // OTIMIZAÇÃO: Throttle recarregamento para evitar muitas requisições
    let reloadTimeout: NodeJS.Timeout | null = null;
    let lastReloadTime = 0;
    const THROTTLE_DELAY = 500;
    const MIN_RELOAD_INTERVAL = 1000; // Mínimo de 1 segundo entre reloads

    const reloadWithThrottle = (immediate = false) => {
      const now = Date.now();
      
      // Se já está carregando, ignorar nova chamada
      if (isLoadingRef.current && !immediate) {
        return;
      }

      // Limpar timeout anterior se existir
      if (reloadTimeout) {
        clearTimeout(reloadTimeout);
        reloadTimeout = null;
      }

      if (immediate) {
        // Para eventos imediatos, verificar se passou o intervalo mínimo
        if (now - lastReloadTime < MIN_RELOAD_INTERVAL) {
          // Se não passou, agendar para depois
          reloadTimeout = setTimeout(() => {
            lastReloadTime = Date.now();
            loadOrders({ background: true });
          }, MIN_RELOAD_INTERVAL - (now - lastReloadTime));
        } else {
          lastReloadTime = now;
          loadOrders({ background: true });
        }
      } else {
        // Para eventos não imediatos, usar throttle normal
        reloadTimeout = setTimeout(() => {
          const currentTime = Date.now();
          if (currentTime - lastReloadTime >= MIN_RELOAD_INTERVAL) {
            lastReloadTime = currentTime;
            loadOrders({ background: true });
          }
        }, THROTTLE_DELAY);
      }
    };

    // Realtime: escuta mudanças em orders (INSERT, UPDATE, DELETE)
    const channel = supabase
      .channel(`orders-realtime-${establishment.id}`)
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'orders', 
        filter: `establishment_id=eq.${establishment.id}` 
      }, (payload) => {
        const isInsert = payload.new && !payload.old;
        reloadWithThrottle(isInsert);
      })
      .subscribe();

    const handleNewOrderNotification = () => {
      reloadWithThrottle(true);
    };
    
    window.addEventListener('new-order-notification', handleNewOrderNotification);

    return () => {
      if (reloadTimeout) {
        clearTimeout(reloadTimeout);
        reloadTimeout = null;
      }
      supabase.removeChannel(channel);
      window.removeEventListener('new-order-notification', handleNewOrderNotification);
    };
  }, [establishment?.id]);

  const isFromNaBrasaSite = useCallback((order: Order) => {
    return orderIsFromNaBrasaSite(order);
  }, []);

  const isFromOnlineMenu = useCallback((order: Order) => {
    if (isFromNaBrasaSite(order)) {
      return false;
    }
    if (
      order.channel === "online" ||
      order.origin === "site" ||
      order.origin === "cardapio_online"
    ) {
      return true;
    }
    if (order.source_domain && String(order.source_domain).trim() !== "") {
      return true;
    }
    return false;
  }, [isFromNaBrasaSite]);

  /** True quando o pagamento ainda não foi marcado como recebido (compatível com null/"" no banco). */
  const isOrderPaymentUnconfirmed = useCallback((order: Order) => {
    const s = String(order.payment_status ?? "").trim().toLowerCase();
    return s !== "paid" && s !== "cancelled";
  }, []);

  /** Site Na Brasa ou cardápio online: aceitar/imprimir só com caixa aberto; número # vem na aceitação. */
  const orderRequiresCashToAccept = useCallback(
    (order: Order) => isFromNaBrasaSite(order) || isFromOnlineMenu(order),
    [isFromNaBrasaSite, isFromOnlineMenu]
  );

  const isPDVOrder = useCallback((order: Order) => {
    if (order.source_domain && String(order.source_domain).trim() !== '') {
      return false;
    }
    if (isFromNaBrasaSite(order)) {
      return false;
    }
    if (order.channel === "online" || order.origin === "site") {
      return false;
    }
    if (order.channel === "totem" || order.origin === "totem") {
      return false;
    }
    return true;
  }, [isFromNaBrasaSite]);

  const filteredOrders = useMemo(() => {
    let filtered = orders;

    if (activeTab === "pending") {
      if (isNaBrasa) {
        filtered = filtered.filter(order => {
          if (!isFromNaBrasaSite(order)) return false;
          if (order.status === "cancelled" && order.rejection_reason) return false;
          
          const statusNormalized = String(order.status).trim().toLowerCase();
          const statusConfirmed = statusNormalized === "completed" || statusNormalized === "ready";
          const paymentConfirmed = String(order.payment_status).trim().toLowerCase() === "paid";
          if (statusConfirmed && paymentConfirmed) return false;
          
          return true;
        });
      } else {
        filtered = filtered.filter(order => {
          if (!isFromOnlineMenu(order)) return false;
          if (order.status === "cancelled" && order.rejection_reason) return false;

          const statusNormalized = String(order.status).trim().toLowerCase();
          const statusConfirmed = statusNormalized === "completed" || statusNormalized === "ready";
          const paymentConfirmed = String(order.payment_status).trim().toLowerCase() === "paid";
          if (statusConfirmed && paymentConfirmed) return false;

          return true;
        });
      }
    } else if (activeTab === "totem") {
      filtered = filtered.filter(order => {
        return order.channel === "totem" || order.origin === "totem";
      });
    } else if (activeTab === "completed") {
      if (isNaBrasa) {
        filtered = filtered.filter(order => {
          if (order.status === "cancelled" && order.rejection_reason) return false;
          if (isFromNaBrasaSite(order)) return false;
          if (order.channel === "totem" || order.origin === "totem") return false;
          
          const hasNoSourceDomain = !order.source_domain || String(order.source_domain).trim() === '';
          const isNotOnline = order.channel !== "online" && order.origin !== "site";
          const isPDV = hasNoSourceDomain && isNotOnline;
          const isPDVPending = isPDV && (order.status === "pending" || order.payment_status === "pending");
          
          return isPDVPending;
        });
      } else {
        filtered = filtered.filter(order => {
          if (order.channel === "totem" || order.origin === "totem") return false;
          
          const hasNoSourceDomain = !order.source_domain || String(order.source_domain).trim() === '';
          const isNotNaBrasa = !isFromNaBrasaSite(order);
          const isNotOnline = order.channel !== "online" && order.origin !== "site";
          const isPDV = hasNoSourceDomain && isNotNaBrasa && isNotOnline;
          
          const isPending = order.status === "pending" || order.payment_status === "pending";
          return isPDV && isPending;
        });
      }
    } else if (activeTab === "rejected") {
      filtered = filtered.filter(order => 
        order.status === "cancelled" && order.rejection_reason
      );
    } else if (activeTab === "to_receive") {
      // Aba "A RECEBER" - apenas pedidos fiado não recebidos
      filtered = filtered.filter(order => 
        order.is_credit_sale === true && 
        !order.credit_received_at &&
        order.payment_status !== 'cancelled'
      );
    } else if (activeTab === "all") {
      filtered = filtered.filter(order => {
        if (order.status === "cancelled" && order.rejection_reason) return false;
        
        // Excluir pedidos fiado não recebidos da aba "Todos" (eles vão para "A RECEBER")
        if (order.is_credit_sale === true && !order.credit_received_at) {
          return false;
        }
        
        const statusNormalized = String(order.status).trim().toLowerCase();
        const isStatusFinal = statusNormalized === "completed" || statusNormalized === "ready";
        const isPaymentPaid = String(order.payment_status).trim().toLowerCase() === "paid";
        const isFullyConfirmed = isStatusFinal && isPaymentPaid;
        
        if (isPDVOrder(order) && !isFullyConfirmed) return false;
        if ((isFromNaBrasaSite(order) || isFromOnlineMenu(order)) && !isFullyConfirmed) return false;
        
        return isFullyConfirmed;
      });

      if (selectedDate) {
        const [year, month, day] = selectedDate.split('-').map(Number);
        filtered = filtered.filter(order => {
          const orderDate = new Date(order.created_at);
          const orderYear = orderDate.getFullYear();
          const orderMonth = orderDate.getMonth() + 1;
          const orderDay = orderDate.getDate();
          return orderYear === year && orderMonth === month && orderDay === day;
        });
      } else if (!showAllDates) {
        const today = new Date();
        const todayYear = today.getFullYear();
        const todayMonth = today.getMonth() + 1;
        const todayDay = today.getDate();
        filtered = filtered.filter(order => {
          const orderDate = new Date(order.created_at);
          const orderYear = orderDate.getFullYear();
          const orderMonth = orderDate.getMonth() + 1;
          const orderDay = orderDate.getDate();
          return orderYear === todayYear && orderMonth === todayMonth && orderDay === todayDay;
        });
      }

      if (selectedPaymentMethod) {
        filtered = filtered.filter((order) => {
          if (selectedPaymentMethod === PAYMENT_METHOD_CARTAO) {
            return isCardPaymentMethod(order.payment_method);
          }
          return order.payment_method === selectedPaymentMethod;
        });
      }

      if (showDeliveries) {
        filtered = filtered.filter(order => order.order_type === 'delivery');
      }

      // Sem marcar PDV/Site: mostrar todos os canais (do dia). Com filtros: restringe ao marcado.
      if (showPDV || showSite) {
        if (showPDV && !showSite) {
          filtered = filtered.filter(order => isPDVOrder(order));
        } else if (!showPDV && showSite) {
          filtered = filtered.filter(order => isFromNaBrasaSite(order) || isFromOnlineMenu(order));
        }
        // showPDV && showSite: mesma lista (sem filtro extra de canal)
      }
    }

    if (searchTerm) {
      filtered = filtered.filter(order =>
        order.order_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.customer_phone?.includes(searchTerm)
      );
    }

    return filtered;
  }, [orders, activeTab, isNaBrasa, showAllDates, showPDV, showSite, showDeliveries, selectedDate, selectedPaymentMethod, searchTerm, isFromNaBrasaSite, isFromOnlineMenu, isPDVOrder]);

  const { data: messageTemplates } = useMessageTemplates(establishment?.id);
  const { data: messageSummary } = useOrderMessageSummary(useMemo(() => filteredOrders.map((o) => o.id), [filteredOrders]));

  const filteredOrdersTotal = useMemo(() => {
    if (!filteredOrders.length) return 0;
    return filteredOrders.reduce((sum, order) => {
      const value = typeof order.total_amount === "number" ? order.total_amount : 0;
      return sum + value;
    }, 0);
  }, [filteredOrders]);

  const rejectedOrdersTotal = useMemo(() => {
    if (!filteredOrders.length || activeTab !== "rejected") return 0;
    return filteredOrders.reduce((sum, order) => {
      if (order.status === "cancelled" && order.rejection_reason) {
        const value = typeof order.total_amount === "number" ? order.total_amount : 0;
        return sum + value;
      }
      return sum;
    }, 0);
  }, [filteredOrders, activeTab]);

  const checkAuth = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        navigate("/auth");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("establishment_id")
        .eq("user_id", session.user.id)
        .single();

      if (profile?.establishment_id) {
        const { data: est } = await supabase
          .from("establishments")
          .select("*")
          .eq("id", profile.establishment_id)
          .single();
        
        if (est) {
          setEstablishment(est);
          
          const userIsSystemAdmin = isSystemAdmin(session.user.email);
          if (!userIsSystemAdmin) {
            const establishmentName = est.name?.toLowerCase() || '';
            const isNaBrasaUser = isNaBrasaName(establishmentName);
            setIsNaBrasa(isNaBrasaUser);
          } else {
            setIsNaBrasa(false);
          }
        }
      }
    } catch (error) {
      navigate("/auth");
    }
  };

  const loadOrders = async (opts?: { background?: boolean }) => {
    if (isLoadingRef.current) return;

    try {
      if (!establishment?.id) return;

      isLoadingRef.current = true;
      const background = !!opts?.background;
      
      if (!background && firstLoadRef.current) {
        setLoading(true);
      }
      
      const cutoffDate = new Date();
      cutoffDate.setMonth(cutoffDate.getMonth() - 3);
      
      const { data, error } = await supabase
        .from("orders")
        .select(`
          *,
          order_items (
            *,
            products (name, categories(name))
          )
        `)
        .eq("establishment_id", establishment.id)
        .gte("created_at", cutoffDate.toISOString())
        .order("created_at", { ascending: false });

      if (error) throw error;
      
      setOrders(data || []);
    } catch (error: any) {
      if (error?.code !== 'PGRST301' && error?.message !== 'The user aborted a request') {
        toast.error("Erro ao carregar pedidos");
      }
    } finally {
      isLoadingRef.current = false;
      if (firstLoadRef.current) {
        setLoading(false);
        firstLoadRef.current = false;
      }
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      const { error: itemsError } = await supabase
        .from("order_items")
        .delete()
        .eq("order_id", orderId);
      if (itemsError) throw itemsError;

      await supabase
        .from("pix_payments")
        .delete()
        .eq("order_id", orderId);

      const { error } = await supabase
        .from("orders")
        .delete()
        .eq("id", orderId);
      if (error) throw error;

      toast.success("Pedido excluído com sucesso");
      loadOrders();
    } catch (error) {
      toast.error("Erro ao excluir pedido");
    }
  };

  const handleSavePaymentMethod = async (
    order: Order,
    newPaymentMethod: OrderPaymentMethod
  ) => {
    setSavingPaymentMethod(true);
    try {
      const paymentMethodChanged = newPaymentMethod !== order.payment_method;

      const { error } = await supabase
        .from("orders")
        .update({ payment_method: newPaymentMethod })
        .eq("id", order.id);

      if (error) throw error;

      toast.success("Forma de pagamento atualizada");
      setIsPaymentModalOpen(false);
      setOrderForPaymentChange(null);
      loadOrders();

      if (paymentMethodChanged) {
        setPendingPrintAfterPaymentChange({
          orderId: order.id,
          newPaymentMethod,
          fallbackOrder: order,
        });
        setPrintAfterPaymentChangeOpen(true);
      }
    } catch (error: any) {
      console.error("Erro ao atualizar forma de pagamento:", error);
      toast.error(
        `Erro ao atualizar forma de pagamento: ${error.message || "Erro desconhecido"}`
      );
    } finally {
      setSavingPaymentMethod(false);
    }
  };

  const openPaymentMethodModal = (order: Order) => {
    setOrderForPaymentChange(order);
    setIsPaymentModalOpen(true);
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedOrder) return;

    try {
      const formData = new FormData(e.target as HTMLFormElement);
      
      const newPaymentMethod = editPaymentMethod || formData.get("payment_method") as string || selectedOrder.payment_method;
      const paymentMethodChanged = newPaymentMethod !== selectedOrder.payment_method;
      
      const updateData = {
        customer_name: formData.get("customer_name") as string,
        customer_phone: formData.get("customer_phone") as string,
        status: formData.get("status") as string,
        payment_status: formData.get("payment_status") as string,
        payment_method: newPaymentMethod,
        notes: formData.get("notes") as string,
        table_number: formData.get("table_number") as string,
      };

      const { error } = await supabase
        .from("orders")
        .update(updateData)
        .eq("id", selectedOrder.id);

      if (error) throw error;

      toast.success("Pedido atualizado com sucesso");

      const snapshot = selectedOrder;
      setIsEditDialogOpen(false);
      setSelectedOrder(null);
      setEditPaymentMethod("");
      loadOrders();

      if (paymentMethodChanged && snapshot) {
        setPendingPrintAfterPaymentChange({
          orderId: snapshot.id,
          newPaymentMethod,
          fallbackOrder: snapshot,
        });
        setPrintAfterPaymentChangeOpen(true);
      }
    } catch (error: any) {
      console.error('Erro ao atualizar pedido:', error);
      toast.error(`Erro ao atualizar pedido: ${error.message || 'Erro desconhecido'}`);
    }
  };


  const confirmPrintAfterPaymentMethodChange = async () => {
    const pending = pendingPrintAfterPaymentChange;
    if (!pending) return;

    const { orderId, newPaymentMethod, fallbackOrder } = pending;

    try {
      const { data: updatedOrder, error: fetchError } = await supabase
        .from("orders")
        .select(`
          *,
          order_items (
            *,
            products (
              id,
              name,
              price,
              categories (
                name
              )
            )
          )
        `)
        .eq("id", orderId)
        .single();

      if (!fetchError && updatedOrder) {
        const orderToPrint: Order = {
          ...fallbackOrder,
          ...updatedOrder,
          payment_method: newPaymentMethod,
          order_items: updatedOrder.order_items || fallbackOrder.order_items || [],
        } as Order;
        await handlePrintOrder(orderToPrint);
      } else {
        console.error("Erro ao buscar pedido atualizado:", fetchError);
        const orderToPrint: Order = {
          ...fallbackOrder,
          payment_method: newPaymentMethod,
        } as Order;
        await handlePrintOrder(orderToPrint);
      }
    } catch (printError: unknown) {
      console.error("Erro ao imprimir recibo:", printError);
      toast.warning("Pedido atualizado, mas não foi possível imprimir o recibo");
    } finally {
      setPrintAfterPaymentChangeOpen(false);
      setPendingPrintAfterPaymentChange(null);
    }
  };

  const formatCPF = (value: string): string => {
    const digits = value.replace(/\D/g, '');
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
    if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
  };

  const handlePrintNonFiscalReceipt = async (order: Order) => {
    setOrderForNonFiscal(order);
    setCustomerPhoneNonFiscal(order.customer_phone ? phoneMask(order.customer_phone) : "");
    setCustomerCpf("");
    setShowNonFiscalModal(true);
  };

  const printNonFiscalReceiptWithData = async (order: Order, cpf?: string, phone?: string) => {
    if (!establishment) {
      toast.error("Erro ao carregar informações do estabelecimento");
      return;
    }

    const items = order.order_items?.map(item => ({
      name: resolveOrderItemDisplayName(item),
      quantity: item.quantity,
      unitPrice: item.unit_price,
      totalPrice: item.total_price,
      notes: item.notes || undefined
    })) || [];

    const nonFiscalData: NonFiscalReceiptData = {
      orderNumber: order.order_number,
      orderId: order.id,
      items,
      subtotal: order.subtotal,
      discountAmount: order.discount_amount || 0,
      deliveryFee: order.delivery_fee || 0,
      taxAmount: order.tax_amount || 0,
      totalAmount: order.total_amount,
      establishmentName: establishment.name || "",
      establishmentAddress: (establishment as any)?.address,
      establishmentCnpj: (establishment as any)?.cnpj,
      establishmentPhone: (establishment as any)?.phone,
      customerName: order.customer_name || "Cliente",
      customerPhone: phone || order.customer_phone,
      customerCpf: cpf,
      paymentMethod: order.payment_method,
      createdAt: order.created_at
    };

    try {
      await printNonFiscalReceipt(nonFiscalData);
      toast.success("Cupom não fiscal enviado para impressão");
      setShowNonFiscalModal(false);
      setOrderForNonFiscal(null);
      setCustomerCpf("");
      setCustomerPhoneNonFiscal("");
    } catch (error) {
      toast.error("Erro ao imprimir cupom não fiscal");
    }
  };

  const handleConfirmNonFiscalPrint = () => {
    if (!orderForNonFiscal) return;

    if (!customerPhoneNonFiscal || !customerPhoneNonFiscal.trim()) {
      toast.error("Por favor, informe o telefone do cliente");
      return;
    }

    const cpfClean = customerCpf.replace(/\D/g, '');
    const phoneClean = customerPhoneNonFiscal.replace(/\D/g, '');

    printNonFiscalReceiptWithData(orderForNonFiscal, cpfClean || undefined, phoneClean);
  };

  const handleRejectOrder = async () => {
    if (!orderToReject) return;
    
    if (!rejectionReason.trim()) {
      toast.error("Por favor, informe a justificativa para recusar o pedido");
      return;
    }

    try {
      const { error } = await supabase
        .from("orders")
        .update({ 
          status: "cancelled",
          rejection_reason: rejectionReason.trim()
        })
        .eq("id", orderToReject);

      if (error) throw error;

      toast.success("Pedido recusado com sucesso");
      setOrderToReject(null);
      setRejectionReason("");
      loadOrders();
    } catch (error) {
      toast.error("Erro ao recusar pedido");
    }
  };

  const continueAcceptAndPrintFlow = async (
    order: Order,
    options?: { autoMode?: boolean }
  ) => {
    const isDelivery = order.order_type === "delivery";

    if (isDelivery && establishment) {
      const { data: boys, error } = await supabase
        .from("delivery_boys")
        .select("id, name")
        .eq("establishment_id", establishment.id)
        .eq("active", true)
        .order("name");

      if (!error && boys && boys.length > 0) {
        if (options?.autoMode || boys.length === 1) {
          await handleAcceptAndPrintOrder(order, boys[0].id);
          return;
        }
        setDeliveryBoys(boys);
        setPendingOrderForAccept(order);
        setSelectedDeliveryBoyId("");
        setShowDeliveryBoyDialog(true);
        return;
      }
    }

    await handleAcceptAndPrintOrder(order);
  };

  const requestAcceptAndPrint = (order: Order) => {
    if (orderRequiresCashToAccept(order)) {
      setPendingPaymentConfirmOrder(order);
      setShowPaymentConfirmDialog(true);
      return;
    }
    void continueAcceptAndPrintFlow(order);
  };

  const confirmAcceptAndPrintAfterPaymentCheck = async () => {
    const order = pendingPaymentConfirmOrder;
    if (!order) return;
    setShowPaymentConfirmDialog(false);
    setPendingPaymentConfirmOrder(null);
    await continueAcceptAndPrintFlow(order);
  };

  const continueAcceptAndPrintFlowRef = useRef(continueAcceptAndPrintFlow);
  continueAcceptAndPrintFlowRef.current = continueAcceptAndPrintFlow;

  useEffect(() => {
    if (!establishment?.id) return;
    setAutoAcceptOrders(getAutoAcceptOrdersEnabled(establishment.id));

    const onStorageChange = (e: StorageEvent) => {
      if (e.key === `burguer_auto_accept_orders_${establishment.id}`) {
        setAutoAcceptOrders(e.newValue === "1");
      }
    };
    const onCustomChange = (e: Event) => {
      const detail = (e as CustomEvent<{ establishmentId: string; enabled: boolean }>)
        .detail;
      if (detail?.establishmentId === establishment.id) {
        setAutoAcceptOrders(detail.enabled);
      }
    };
    window.addEventListener("storage", onStorageChange);
    window.addEventListener("auto-accept-orders-changed", onCustomChange);
    return () => {
      window.removeEventListener("storage", onStorageChange);
      window.removeEventListener("auto-accept-orders-changed", onCustomChange);
    };
  }, [establishment?.id]);

  useEffect(() => {
    if (!establishment?.id) {
      registerAutoAcceptProcessor(null);
      return;
    }

    registerAutoAcceptProcessor(async (orderId: string) => {
      if (!getAutoAcceptOrdersEnabled(establishment.id)) return;

      try {
        const fetched = await fetchOrderForAutoAccept(orderId);
        if (!fetched || !isPendingSiteOrderForAutoAccept(fetched)) return;

        const dup = await checkAndRejectIfDuplicate(
          fetched as OrderDuplicateCandidate,
          establishment.id
        );
        if (dup.isDuplicate) {
          toast.warning("Pedido duplicado recusado automaticamente", {
            description: `Mantido pedido #${dup.keptOrderNumber}`,
            duration: 8000,
          });
          loadOrders();
          return;
        }

        const orderForAccept = fetched as Order;
        await continueAcceptAndPrintFlowRef.current(orderForAccept, {
          autoMode: true,
        });
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : "";
        if (msg === "CAIXA_FECHADO") {
          toast.error(
            "Aceite automático: abra o caixa no PDV para aceitar pedidos do site."
          );
        } else {
          console.error("[auto-accept bridge]", error);
        }
      }
    });

    return () => registerAutoAcceptProcessor(null);
  }, [establishment?.id]);

  const processPendingAutoAcceptBacklog = async () => {
    if (!establishment?.id || !getAutoAcceptOrdersEnabled(establishment.id)) return;

    const bridge = getAutoAcceptProcessor();
    if (!bridge) return;

    const pending = orders.filter((o) => isPendingSiteOrderForAutoAccept(o));
    for (const o of pending) {
      await bridge(o.id);
      await new Promise((r) => setTimeout(r, 800));
    }
  };

  const handleToggleAutoAccept = (enabled: boolean) => {
    if (!establishment?.id) return;
    if (enabled && !hasOpenSession) {
      toast.error("Abra o caixa antes de ativar o aceite automático de pedidos.");
      return;
    }
    setAutoAcceptOrders(enabled);
    setAutoAcceptOrdersEnabled(establishment.id, enabled);
    if (enabled) {
      toast.success("Aceite automático ativado", {
        description: "Novos pedidos do site serão aceitos e impressos automaticamente.",
      });
      void processPendingAutoAcceptBacklog();
    } else {
      toast.info("Aceite automático desativado");
    }
  };

  const handleAcceptAndPrintOrder = async (order: Order, deliveryBoyId?: string) => {
    try {

      if (orderRequiresCashToAccept(order)) {
        if (cashLoading) {
          toast.error("Verificando o caixa… tente novamente em instantes.");
          return;
        }
        if (!hasOpenSession) {
          toast.error(
            "Abra o caixa no PDV para aceitar este pedido. Sem caixa aberto o valor não entra no caixa do dia."
          );
          return;
        }
      }

      const updateData: any = {
        accepted_and_printed_at: new Date().toISOString()
      };

      if (orderRequiresCashToAccept(order) && establishment) {
        try {
          const { data: newOrderNumber, error: orderNumberError } = await supabase.rpc(
            "get_next_order_number",
            { p_establishment_id: establishment.id }
          );

          if (!orderNumberError && newOrderNumber) {
            updateData.order_number = newOrderNumber;
          }
        } catch {
          // Mantém número provisório (ex.: ONLINE-…) se a RPC falhar
        }
      }

      const isDelivery = isDeliveryOrder(order);
      const hasDeliveryBoy = order.delivery_boy_id !== null && order.delivery_boy_id !== undefined;

      if (isDelivery) {
        updateData.order_type = "delivery";
        updateData.delivery_type = "delivery";
      }

      if (deliveryBoyId) {
        updateData.delivery_boy_id = deliveryBoyId;
      } else if (isDelivery && !hasDeliveryBoy && establishment) {
        const { data: deliveryBoys, error: deliveryBoysError } = await supabase
          .from("delivery_boys")
          .select("id")
          .eq("establishment_id", establishment.id)
          .eq("active", true)
          .order("name")
          .limit(1);
        
        if (!deliveryBoysError && deliveryBoys && deliveryBoys.length > 0) {
          updateData.delivery_boy_id = deliveryBoys[0].id;
        }
      }
      
      const { data: updatedOrder, error } = await supabase
        .from("orders")
        .update(updateData)
        .eq("id", order.id)
        .select()
        .single();

      if (error) throw error;

      const orderToPrint = {
        ...(updatedOrder || order),
        order_items: order.order_items,
      } as Order;
      
      if (establishment) {
        try {
          const { data: stockResult, error: stockError } = await supabase.rpc(
            'apply_stock_deduction_for_order',
            {
              p_establishment_id: establishment.id,
              p_order_id: order.id
            }
          );
        } catch (stockErr) {
          // Não bloquear a aceitação se houver erro no estoque
        }
      }
      
      await handlePrintOrder(orderToPrint);

      toast.success("Pedido aceito e enviado para impressão");
      loadOrders();
    } catch (error: any) {
      toast.error(error?.message || "Erro ao aceitar pedido");
    }
  };

  const handleMarkPaymentAsPaid = async (orderId: string) => {
    try {
      const { error } = await supabase
        .from("orders")
        .update({ 
          payment_status: "paid"
        })
        .eq("id", orderId);

      if (error) throw error;

      toast.success("Pagamento confirmado com sucesso");
      loadOrders();
    } catch (error) {
      toast.error("Erro ao confirmar pagamento");
    }
  };

  const handleMarkDeliveryAsCompleted = async (orderId: string) => {
    try {
      const { error } = await supabase
        .from("orders")
        .update({ 
          status: "completed"
        })
        .eq("id", orderId);

      if (error) throw error;

      toast.success("Entrega confirmada com sucesso");
      loadOrders();
    } catch (error) {
      toast.error("Erro ao confirmar entrega");
    }
  };

  const handleMarkAsReady = async (orderId: string) => {
    try {
      // Buscar o pedido completo para verificar se é entrega
      const { data: order, error: fetchError } = await supabase
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .single();

      if (fetchError) throw fetchError;
      if (!order) throw new Error("Pedido não encontrado");

      // Atualizar status para "ready"
      const { error } = await supabase
        .from("orders")
        .update({ status: "ready" })
        .eq("id", orderId);

      if (error) throw error;

      // Se for entrega e tiver telefone do cliente, enviar mensagem
      if (order.order_type === 'delivery' && order.customer_phone) {
        try {
          await sendTemplateMessage({
            establishmentId: order.establishment_id,
            order,
            kind: "saiu_entrega",
            templates: messageTemplates,
            establishment,
          });
          toast.success("Pedido marcado como pronto e mensagem enviada ao cliente!");
        } catch (whatsappError) {
          // Se falhar ao enviar WhatsApp, ainda marca como pronto
          toast.warning(`Pedido marcado como pronto, mas a mensagem não foi enviada: ${(whatsappError as Error).message}`);
        }
      } else {
        toast.success("Pedido marcado como pronto para retirada");
      }

      loadOrders();
    } catch (error: any) {
      console.error('Erro ao marcar pedido como pronto:', error);
      toast.error("Erro ao marcar pedido como pronto");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
          <p className="mt-4 text-muted-foreground">Carregando pedidos...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      
      <main 
        className="transition-all duration-300 ease-in-out"
        style={{
          marginLeft: isDesktop ? `${sidebarWidth}px` : '0px',
          padding: '1.5rem',
          minHeight: '100vh',
          height: '100vh',
          overflowY: 'auto'
        }}
      >
        <div className="w-full">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-3xl font-bold text-foreground">Gerenciar Pedidos</h1>
            <div className="flex flex-wrap items-center gap-4">
              <div
                className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${
                  autoAcceptOrders
                    ? "border-[#f97316] bg-[#fff7ed] dark:bg-orange-950/20"
                    : "border-border bg-muted/40"
                }`}
              >
                <Switch
                  id="auto-accept-orders"
                  checked={autoAcceptOrders}
                  onCheckedChange={handleToggleAutoAccept}
                />
                <Label
                  htmlFor="auto-accept-orders"
                  className="text-sm font-medium cursor-pointer leading-tight"
                >
                  Aceitar pedidos automaticamente
                  {autoAcceptOrders && (
                    <span className="block text-xs font-normal text-muted-foreground">
                      Duplicados serão recusados
                    </span>
                  )}
                </Label>
              </div>
              <div className="relative">
                <Search className="h-4 w-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Buscar pedidos..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 w-64"
                />
              </div>
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList className={`grid w-full ${isNaBrasa ? 'grid-cols-6' : 'grid-cols-5'}`}>
              <TabsTrigger value="pending" className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Pendentes (Cardápio Online)
              </TabsTrigger>
              <TabsTrigger value="completed" className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4" />
                PDV / Concluídos
              </TabsTrigger>
              <TabsTrigger value="totem" className="flex items-center gap-2">
                <Monitor className="h-4 w-4" />
                Totem
              </TabsTrigger>
              <TabsTrigger value="to_receive" className="flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                A RECEBER
                {orders.filter(o => o.is_credit_sale === true && !o.credit_received_at && o.payment_status !== 'cancelled').length > 0 && (
                  <Badge variant="destructive" className="ml-1">
                    {orders.filter(o => o.is_credit_sale === true && !o.credit_received_at && o.payment_status !== 'cancelled').length}
                  </Badge>
                )}
              </TabsTrigger>
              {isNaBrasa && (
                <TabsTrigger value="rejected" className="flex items-center gap-2">
                  <XCircle className="h-4 w-4" />
                  Recusados
                </TabsTrigger>
              )}
              <TabsTrigger value="all" className="flex items-center gap-2">
                <Package className="h-4 w-4" />
                Todos os Pedidos
              </TabsTrigger>
            </TabsList>

            <TabsContent value={activeTab} className="space-y-6">
              {activeTab === "all" && (
                <Card className="p-4">
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id="showAllDates"
                          checked={showAllDates}
                          onCheckedChange={(checked) => {
                            setShowAllDates(checked === true);
                            if (checked === true) {
                              setSelectedDate(""); // Limpar data selecionada quando mostrar todos
                            }
                          }}
                        />
                        <Label htmlFor="showAllDates" className="text-sm font-normal cursor-pointer">
                          Mostrar todos os pedidos
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id="showPDV"
                          checked={showPDV}
                          onCheckedChange={(checked) => setShowPDV(checked === true)}
                        />
                        <Label htmlFor="showPDV" className="text-sm font-normal cursor-pointer">
                          PDV
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id="showSite"
                          checked={showSite}
                          onCheckedChange={(checked) => setShowSite(checked === true)}
                        />
                        <Label htmlFor="showSite" className="text-sm font-normal cursor-pointer">
                          Site
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id="showDeliveries"
                          checked={showDeliveries}
                          onCheckedChange={(checked) => setShowDeliveries(checked === true)}
                        />
                        <Label htmlFor="showDeliveries" className="text-sm font-normal cursor-pointer">
                          Entregas
                        </Label>
                      </div>
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-4">
                      {/* Filtro por Data */}
                      <div className="flex flex-col gap-2">
                        <Label htmlFor="filterDate" className="text-sm font-medium">
                          Filtrar por Data
                        </Label>
                        <Input
                          id="filterDate"
                          type="date"
                          value={selectedDate}
                          onChange={(e) => {
                            setSelectedDate(e.target.value);
                            // Não desmarcar "mostrar todos" - permitir filtrar por data mesmo com "todos" marcado
                          }}
                          className="w-full lg:w-auto"
                        />
                      </div>

                      {/* Filtro por Método de Pagamento */}
                      <div className="flex flex-col gap-2">
                        <Label htmlFor="filterPaymentMethod" className="text-sm font-medium">
                          Filtrar por Pagamento
                        </Label>
                        <Select
                          value={selectedPaymentMethod || "all"}
                          onValueChange={(value) => {
                            setSelectedPaymentMethod(value === "all" ? "" : value);
                          }}
                        >
                          <SelectTrigger className="w-full lg:w-[200px]">
                            <SelectValue placeholder="Todos os métodos" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">Todos os métodos</SelectItem>
                            <SelectItem value="dinheiro">Dinheiro</SelectItem>
                            <SelectItem value="pix">PIX</SelectItem>
                            <SelectItem value={PAYMENT_METHOD_CARTAO}>Cartão</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Botão para limpar filtros */}
                      {(selectedDate || selectedPaymentMethod) && (
                        <div className="flex flex-col gap-2">
                          <Label className="text-sm font-medium opacity-0 pointer-events-none">
                            &nbsp;
                          </Label>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedDate("");
                              setSelectedPaymentMethod("");
                            }}
                            className="h-10"
                          >
                            Limpar Filtros
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              )}
              
              {/* Contador de pedidos filtrados */}
              {filteredOrders.length > 0 && (
                <Card className="p-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <Package className="h-5 w-5 text-muted-foreground" />
                      <span className="text-sm font-semibold">
                        {filteredOrders.length} {filteredOrders.length === 1 ? 'item' : 'itens'}
                      </span>
                    </div>
                    {activeTab === "all" && (
                      <div className="flex flex-col items-end text-right text-sm">
                        <span className="font-medium text-muted-foreground">
                          Total dos pedidos filtrados
                        </span>
                        <span className="font-semibold">
                          {formatCurrencyBR(filteredOrdersTotal)}
                        </span>
                      </div>
                    )}
                    {activeTab === "rejected" && (
                      <div className="flex flex-col items-end text-right text-sm">
                        <span className="font-medium text-muted-foreground">
                          Total em pedidos recusados
                        </span>
                        <span className="font-semibold text-red-600 dark:text-red-400">
                          {formatCurrencyBR(rejectedOrdersTotal)}
                        </span>
                      </div>
                    )}
                    {(showPDV || showSite || showDeliveries || selectedDate || selectedPaymentMethod || searchTerm) && (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                        <span className="font-medium">Filtros:</span>
                        {showPDV && <Badge variant="outline" className="text-xs">PDV</Badge>}
                        {showSite && <Badge variant="outline" className="text-xs">Site</Badge>}
                        {showDeliveries && <Badge variant="outline" className="text-xs">Entregas</Badge>}
                        {selectedDate && <Badge variant="outline" className="text-xs">Data</Badge>}
                        {selectedPaymentMethod && <Badge variant="outline" className="text-xs">Pagamento</Badge>}
                        {searchTerm && <Badge variant="outline" className="text-xs">Busca</Badge>}
                      </div>
                    )}
                  </div>
                </Card>
              )}
              
              {activeTab === "to_receive" && (
                <Card className="p-4">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold">Pedidos Fiado a Receber</h3>
                      <Badge variant="outline" className="text-sm">
                        {filteredOrders.length} {filteredOrders.length === 1 ? 'pedido' : 'pedidos'}
                      </Badge>
                    </div>
                    {filteredOrders.length === 0 ? (
                      <p className="text-muted-foreground text-center py-8">
                        Não há pedidos fiado pendentes de recebimento
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {filteredOrders.map((order) => {
                          const dueDate = order.credit_due_date ? new Date(order.credit_due_date) : null;
                          const today = new Date();
                          today.setHours(0, 0, 0, 0);
                          const dueDateOnly = dueDate ? new Date(dueDate) : null;
                          if (dueDateOnly) dueDateOnly.setHours(0, 0, 0, 0);
                          const daysOverdue = dueDateOnly ? Math.max(0, Math.floor((today.getTime() - dueDateOnly.getTime()) / (1000 * 60 * 60 * 24))) : 0;
                          const isOverdue = daysOverdue > 0;
                          
                          return (
                            <Card key={order.id} className={`p-4 ${isOverdue ? 'border-red-500 bg-red-50 dark:bg-red-950/20' : ''}`}>
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-2">
                                    <span className="font-semibold">Pedido {order.order_number}</span>
                                    {isOverdue && (
                                      <Badge variant="destructive">
                                        <AlertCircle className="h-3 w-3 mr-1" />
                                        {daysOverdue} {daysOverdue === 1 ? 'dia' : 'dias'} em atraso
                                      </Badge>
                                    )}
                                    {!isOverdue && dueDateOnly && dueDateOnly.getTime() === today.getTime() && (
                                      <Badge variant="outline" className="bg-yellow-100 dark:bg-yellow-900">
                                        <Calendar className="h-3 w-3 mr-1" />
                                        Vence hoje
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                    <div>
                                      <Label className="text-muted-foreground">Cliente</Label>
                                      <p className="font-medium">{order.customer_name || 'N/A'}</p>
                                    </div>
                                    <div>
                                      <Label className="text-muted-foreground">Vencimento</Label>
                                      <p className="font-medium flex items-center gap-1">
                                        <Calendar className="h-4 w-4" />
                                        {dueDate ? dueDate.toLocaleDateString('pt-BR') : 'N/A'}
                                      </p>
                                    </div>
                                    <div>
                                      <Label className="text-muted-foreground">Valor</Label>
                                      <p className="font-medium">{formatCurrencyBR(order.total_amount)}</p>
                                    </div>
                                    <div>
                                      <Label className="text-muted-foreground">Status</Label>
                                      <p className="font-medium text-yellow-600 dark:text-yellow-400">
                                        Aguardando Recebimento
                                      </p>
                                    </div>
                                  </div>
                                </div>
                                <div className="ml-4">
                                  <Button
                                    variant="outline"
                                    onClick={() => navigate(`/credit-sales`)}
                                    className="flex items-center gap-2"
                                  >
                                    <DollarSign className="h-4 w-4" />
                                    Receber
                                  </Button>
                                </div>
                              </div>
                            </Card>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </Card>
              )}

              {filteredOrders.length === 0 && activeTab !== "to_receive" ? (
                <Card className="p-12 text-center">
                  <Package className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
                  <h3 className="text-lg font-semibold mb-2">Nenhum pedido encontrado</h3>
                  <p className="text-muted-foreground">
                    {activeTab === "pending" 
                      ? isNaBrasa
                        ? "Não há pedidos pendentes do site no momento"
                        : "Não há pedidos pendentes do cardápio online no momento"
                      : activeTab === "totem"
                      ? "Não há pedidos do totem no momento"
                      : activeTab === "rejected"
                      ? "Não há pedidos recusados"
                      : activeTab === "all"
                      ? "Não há pedidos no momento"
                      : activeTab === "to_receive"
                      ? "Não há pedidos fiado a receber"
                      : "Não há pedidos do PDV ou concluídos"
                    }
                  </p>
                </Card>
              ) : activeTab !== "to_receive" ? (
                <>
                {filteredOrders.map((order) => {
                  // Helper function to check if order is from hamburguerianabrasa.com.br
                  const fromNaBrasaSite = isFromNaBrasaSite(order);
                  
                  // Helper function to check if order is from online menu (cardápio online)
                  const isFromOnlineMenu =
                    !fromNaBrasaSite &&
                    (order.channel === "online" ||
                      order.origin === "site" ||
                      order.origin === "cardapio_online" ||
                      (order.source_domain && String(order.source_domain).trim() !== ""));
                  
                  // Helper function to check if order is from Totem
                  const isFromTotem = order.channel === "totem" || order.origin === "totem";
                  
                  // Helper function to check if order is from PDV
                  const isPDVOrderCheck = (() => {
                    const hasNoSourceDomain = !order.source_domain || String(order.source_domain).trim() === '';
                    const isNotNaBrasa = !isFromNaBrasaSite(order);
                    const isNotOnline = order.channel !== "online" && order.origin !== "site";
                    const isNotTotem = order.channel !== "totem" && order.origin !== "totem";
                    return hasNoSourceDomain && isNotNaBrasa && isNotOnline && isNotTotem;
                  })();
                  
                  // Para Na Brasa: isPendingOnline apenas para pedidos do site hamburguerianabrasa.com.br
                  // Para outros: isPendingOnline apenas para pedidos do cardápio online
                  const isPendingOnline = isNaBrasa 
                    ? (fromNaBrasaSite && (order.status === "pending" || order.status === "preparing"))
                    : (isFromOnlineMenu && (order.status === "pending" || order.status === "preparing"));

                  return (
                    <Card key={order.id} className="p-6">
                      <div className="flex justify-between items-start">
                        <OrderSummary order={order} fromNaBrasaSite={!!fromNaBrasaSite} isFromOnlineMenu={!!isFromOnlineMenu} isFromTotem={isFromTotem} />

                        <div className="flex flex-col items-end gap-2 ml-4 min-w-0 shrink-0">
                          <div className="flex flex-wrap items-center justify-end gap-2 max-w-full">
                            <TooltipProvider>
                              {/* Botões principais - ações mais importantes visíveis */}
                              
                              {/* Para pedidos do site Na Brasa: Botão principal "Alterar Pagamento" */}
                              {fromNaBrasaSite && (
                                <Button 
                                  variant="default" 
                                  size="sm"
                                  onClick={() => openPaymentMethodModal(order)}
                                  className="h-9 px-4 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white shadow-md hover:shadow-lg transition-all"
                                >
                                  <CreditCard className="h-4 w-4 mr-2" />
                                  Alterar Pagamento
                                </Button>
                              )}

                              {/* Confirmar Pagamento: mesmo critério do badge "Pendente" (não só === 'pending') */}
                              {isOrderPaymentUnconfirmed(order) && (
                                <Button 
                                  variant="default"
                                  size="sm"
                                  onClick={() => handleMarkPaymentAsPaid(order.id)}
                                  className="h-9 px-4 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white shadow-md hover:shadow-lg transition-all"
                                >
                                  <CheckCircleIcon className="h-4 w-4 mr-2" />
                                  Confirmar Pagamento
                                </Button>
                              )}

                              {/* Botão "Pronto Retirada/Entrega" - aparece quando aplicável */}
                              {((order.status === "pending" || order.status === "preparing") && 
                                (isPDVOrderCheck || order.accepted_and_printed_at || 
                                 (activeTab === "totem" && order.status === "pending" && isFromTotem))) && (
                                <Button 
                                  variant="default"
                                  size="sm"
                                  onClick={async () => {
                                    if (order.status === "preparing" || (activeTab === "totem" && order.status === "pending")) {
                                      await handleMarkAsReady(order.id);
                                    } else {
                                      await handleMarkDeliveryAsCompleted(order.id);
                                    }
                                  }}
                                  className="h-9 px-4 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white shadow-md hover:shadow-lg transition-all"
                                >
                                  <Truck className="h-4 w-4 mr-2" />
                                  Pronto
                                </Button>
                              )}

                              {/* Botão "Recusar" para pedidos online pendentes */}
                              {isPendingOnline && order.status === "pending" && !order.accepted_and_printed_at && (
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button 
                                      variant="destructive" 
                                      size="sm"
                                      onClick={() => {
                                        setOrderToReject(order.id);
                                        setRejectionReason("");
                                      }}
                                      className="h-9 px-4 shadow-md hover:shadow-lg transition-all"
                                    >
                                      <XCircle className="h-4 w-4 mr-2" />
                                      Recusar
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Recusar Pedido</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        Tem certeza que deseja recusar o pedido #{order.order_number}? Esta ação não pode ser desfeita.
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <div className="py-4">
                                      <Label htmlFor="rejection-reason" className="text-sm font-medium">
                                        Justificativa * (obrigatório)
                                      </Label>
                                      <Textarea
                                        id="rejection-reason"
                                        value={rejectionReason}
                                        onChange={(e) => setRejectionReason(e.target.value)}
                                        placeholder="Informe o motivo da recusa do pedido..."
                                        className="mt-2"
                                        rows={4}
                                      />
                                    </div>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel onClick={() => {
                                        setOrderToReject(null);
                                        setRejectionReason("");
                                      }}>
                                        Cancelar
                                      </AlertDialogCancel>
                                      <AlertDialogAction 
                                        onClick={handleRejectOrder}
                                        disabled={!rejectionReason.trim()}
                                      >
                                        Recusar Pedido
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              )}

                              {establishment?.id && (
                                <OrderMessageButton
                                  order={order}
                                  establishmentId={establishment.id}
                                  establishment={establishment}
                                  templates={messageTemplates}
                                  lastSent={messageSummary?.[order.id]}
                                />
                              )}

                              {/* Menu dropdown "Mais ações" */}
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button 
                                    variant="outline" 
                                    size="icon"
                                    className="h-9 w-9 border-2 hover:bg-accent"
                                  >
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-56">
                                  <DropdownMenuLabel>Ações do Pedido</DropdownMenuLabel>
                                  <DropdownMenuSeparator />
                                  
                                  {/* Editar no PDV - apenas para pedidos que não são do site Na Brasa */}
                                  {!fromNaBrasaSite && (
                                    <DropdownMenuItem onClick={() => navigate(`/pdv?editOrder=${order.id}`)}>
                                      <SquarePen className="h-4 w-4 mr-2" />
                                      Editar no PDV
                                    </DropdownMenuItem>
                                  )}

                                  {/* Alterar Pagamento (atalho rápido) */}
                                  {isPaymentMethodToConfirm(order.payment_method) && !fromNaBrasaSite && (
                                    <DropdownMenuItem onSelect={(e) => {
                                      e.preventDefault();
                                      openPaymentMethodModal(order);
                                    }}>
                                      <CreditCard className="h-4 w-4 mr-2" />
                                      Alterar Pagamento
                                    </DropdownMenuItem>
                                  )}

                                  {/* Editar Pedido */}
                                  <DropdownMenuItem onSelect={(e) => {
                                    e.preventDefault();
                                    setSelectedOrder(order);
                                    setEditPaymentMethod(order.payment_method || "");
                                    setIsEditDialogOpen(true);
                                  }}>
                                    <Edit className="h-4 w-4 mr-2" />
                                    Editar Pedido
                                  </DropdownMenuItem>

                                  {/* Confirmar Pagamento - no dropdown também para garantir acesso */}
                                  {isOrderPaymentUnconfirmed(order) && (
                                    <DropdownMenuItem onClick={() => handleMarkPaymentAsPaid(order.id)}>
                                      <CheckCircleIcon className="h-4 w-4 mr-2" />
                                      Confirmar Pagamento
                                    </DropdownMenuItem>
                                  )}

                                  {/* Ver Detalhes */}
                                  <Dialog 
                                    open={isViewDetailsDialogOpen && selectedOrder?.id === order.id}
                                    onOpenChange={(open) => {
                                      setIsViewDetailsDialogOpen(open);
                                      if (open) {
                                        setSelectedOrder(order);
                                      } else {
                                        setSelectedOrder(null);
                                        // Prevenir scroll ao fechar o dialog
                                        setTimeout(() => {
                                          window.scrollTo({ top: 0, behavior: 'instant' });
                                        }, 0);
                                      }
                                    }}
                                  >
                                    <DialogTrigger asChild>
                                      <DropdownMenuItem onSelect={(e) => {
                                        e.preventDefault();
                                        setSelectedOrder(order);
                                        setIsViewDetailsDialogOpen(true);
                                      }}>
                                        <Eye className="h-4 w-4 mr-2" />
                                        Ver Detalhes
                                      </DropdownMenuItem>
                                    </DialogTrigger>
                                    <OrderDetailsContent order={order} onPrintNonFiscal={handlePrintNonFiscalReceipt} />
                                  </Dialog>

                                  <DropdownMenuSeparator />

                                  {/* Imprimir/Reimprimir */}
                                  {(activeTab === "all" || activeTab === "totem" || isFromTotem) && (
                                    <DropdownMenuItem onClick={() => handlePrintOrder(order)}>
                                      <Printer className="h-4 w-4 mr-2" />
                                      {activeTab === "all" ? "Reimprimir Pedido" : "Imprimir Pedido"}
                                    </DropdownMenuItem>
                                  )}

                                  <DropdownMenuSeparator />

                                  {/* Excluir Pedido */}
                                  <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                      <DropdownMenuItem 
                                        onSelect={(e) => e.preventDefault()}
                                        className="text-red-600 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-950/20"
                                      >
                                        <Trash2 className="h-4 w-4 mr-2" />
                                        Excluir Pedido
                                      </DropdownMenuItem>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>Confirmar Exclusão</AlertDialogTitle>
                                        <AlertDialogDescription>
                                          Tem certeza que deseja excluir o pedido #{order.order_number}? 
                                          Esta ação não pode ser desfeita.
                                        </AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                        <AlertDialogAction
                                          onClick={() => handleDeleteOrder(order.id)}
                                          className="bg-red-600 hover:bg-red-700"
                                        >
                                          Excluir
                                        </AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TooltipProvider>
                          </div>
                          
                          {/* Botão destacado para aceitar e imprimir - posicionado abaixo dos outros botões */}
                          {isPendingOnline && order.status === "pending" && !order.accepted_and_printed_at && (
                            <Button 
                              variant="default" 
                              size="sm"
                              onClick={() => requestAcceptAndPrint(order)}
                              className="h-8 px-3 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white text-xs font-medium shadow-sm hover:shadow transition-all border border-green-400"
                            >
                              <Printer className="h-3.5 w-3.5 mr-1.5" />
                              Aceitar e Imprimir
                            </Button>
                          )}
                        </div>
                      </div>

                      {order.notes && (
                        <div className="mt-4 p-3 bg-muted rounded-md">
                          <p className="text-sm"><strong>Observações:</strong> {order.notes}</p>
                        </div>
                      )}
                    </Card>
                    );
                  })}
                </>
              ) : null}

              <ChangePaymentMethodModal
                open={isPaymentModalOpen}
                order={orderForPaymentChange}
                onClose={() => {
                  setIsPaymentModalOpen(false);
                  setOrderForPaymentChange(null);
                }}
                onSave={(method) =>
                  orderForPaymentChange
                    ? handleSavePaymentMethod(orderForPaymentChange, method)
                    : Promise.resolve()
                }
                saving={savingPaymentMethod}
              />

              {/* Diálogo de Edição - Compartilhado para todos os pedidos */}
              <Dialog 
                open={isEditDialogOpen && !!selectedOrder} 
                onOpenChange={(open) => {
                  setIsEditDialogOpen(open);
                  if (!open) {
                    setSelectedOrder(null);
                    setEditPaymentMethod("");
                    // Prevenir scroll ao fechar o dialog
                    setTimeout(() => {
                      window.scrollTo({ top: 0, behavior: 'instant' });
                    }, 0);
                  }
                }}
              >
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Editar Pedido #{selectedOrder?.order_number}</DialogTitle>
                    {orderIsFromNaBrasaSite(selectedOrder) && (
                      <p className="text-sm text-muted-foreground mt-2">
                        Ao alterar o método de pagamento e salvar, aparecerá uma confirmação para imprimir o recibo.
                      </p>
                    )}
                  </DialogHeader>
                  {selectedOrder && (
                    <form onSubmit={handleUpdateOrder} className="space-y-4">
                      <div>
                        <Label htmlFor="edit_customer_name">Nome do Cliente</Label>
                        <Input
                          id="edit_customer_name"
                          name="customer_name"
                          defaultValue={selectedOrder.customer_name || ""}
                        />
                      </div>
                      <div>
                        <Label htmlFor="edit_customer_phone">Telefone</Label>
                        <Input
                          id="edit_customer_phone"
                          name="customer_phone"
                          defaultValue={selectedOrder.customer_phone || ""}
                        />
                      </div>
                      <div>
                        <Label htmlFor="edit_status">Status</Label>
                        <select
                          id="edit_status"
                          name="status"
                          defaultValue={selectedOrder.status || ""}
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="pending">Pendente</option>
                          <option value="preparing">Preparando</option>
                          <option value="ready">Pronto</option>
                          <option value="completed">Concluído</option>
                          <option value="cancelled">Cancelado</option>
                        </select>
                      </div>
                      <div>
                        <Label htmlFor="edit_payment_status">Status do Pagamento</Label>
                        <select
                          id="edit_payment_status"
                          name="payment_status"
                          defaultValue={selectedOrder.payment_status || ""}
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="pending">Pendente</option>
                          <option value="paid">Pago</option>
                        </select>
                      </div>
                      <div>
                        <Label htmlFor="edit_payment_method">Método de Pagamento</Label>
                        <Select
                          value={editPaymentMethod || selectedOrder.payment_method || ""}
                          onValueChange={setEditPaymentMethod}
                        >
                          <SelectTrigger id="edit_payment_method">
                            <SelectValue placeholder="Selecione o método de pagamento" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="dinheiro">Dinheiro</SelectItem>
                            <SelectItem value="pix">PIX</SelectItem>
                            <SelectItem value={PAYMENT_METHOD_CARTAO}>Cartão</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="edit_table_number">Mesa</Label>
                        <Input
                          id="edit_table_number"
                          name="table_number"
                          defaultValue={selectedOrder.table_number || ""}
                        />
                      </div>
                      <div>
                        <Label htmlFor="edit_notes">Observações</Label>
                        <Textarea
                          id="edit_notes"
                          name="notes"
                          defaultValue={selectedOrder.notes || ""}
                        />
                      </div>
                      <div className="flex justify-end space-x-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setIsEditDialogOpen(false);
                            setSelectedOrder(null);
                            setEditPaymentMethod("");
                          }}
                        >
                          Cancelar
                        </Button>
                        <Button type="submit">
                          Atualizar
                        </Button>
                      </div>
                    </form>
                  )}
                </DialogContent>
              </Dialog>
            </TabsContent>
          </Tabs>
        </div>
      </main>

        {/* Modal para coletar dados do cliente para cupom não fiscal */}
        <Dialog open={showNonFiscalModal} onOpenChange={setShowNonFiscalModal}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Dados do Cliente - Cupom Não Fiscal</DialogTitle>
              <DialogDescription>
                Preencha os dados do cliente para gerar o cupom não fiscal do pedido #{orderForNonFiscal?.order_number}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="customerPhoneNonFiscal">Telefone *</Label>
                <Input
                  id="customerPhoneNonFiscal"
                  value={customerPhoneNonFiscal}
                  onChange={(e) => setCustomerPhoneNonFiscal(phoneMask(e.target.value))}
                  placeholder="(00) 00000-0000"
                  maxLength={15}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customerCpf">CPF (opcional)</Label>
                <Input
                  id="customerCpf"
                  value={customerCpf}
                  onChange={(e) => {
                    const formatted = formatCPF(e.target.value);
                    if (formatted.replace(/\D/g, '').length <= 11) {
                      setCustomerCpf(formatted);
                    }
                  }}
                  placeholder="000.000.000-00"
                  maxLength={14}
                />
              </div>
            </div>
            <div className="flex justify-end space-x-2 mt-6">
              <Button
                variant="outline"
                onClick={() => {
                  setShowNonFiscalModal(false);
                  setOrderForNonFiscal(null);
                  setCustomerCpf("");
                  setCustomerPhoneNonFiscal("");
                }}
              >
                Cancelar
              </Button>
              <Button onClick={handleConfirmNonFiscalPrint}>
                <Printer className="h-4 w-4 mr-2" />
                Imprimir Cupom
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        
        {/* Dialog para seleção de motoboy - fora do map */}
        <AlertDialog
          open={showPaymentConfirmDialog}
          onOpenChange={(open) => {
            setShowPaymentConfirmDialog(open);
            if (!open) setPendingPaymentConfirmOrder(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="text-base font-semibold leading-snug">
                💳 Forma de pagamento:{" "}
                {getPaymentMethodSiteConfirmLabel(
                  pendingPaymentConfirmOrder?.payment_method
                )}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm pt-1">
                Confirme com o cliente antes de aceitar.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                className="bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800"
                onClick={(e) => {
                  e.preventDefault();
                  void confirmAcceptAndPrintAfterPaymentCheck();
                }}
              >
                <Printer className="h-4 w-4 mr-2" />
                Confirmar e Imprimir
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog open={showDeliveryBoyDialog} onOpenChange={setShowDeliveryBoyDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Selecionar Motoboy para Entrega</DialogTitle>
              <DialogDescription>
                Selecione qual motoboy fará esta entrega. O pedido #{pendingOrderForAccept?.order_number} será aceito e impresso após a seleção.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              {deliveryBoys.map((boy) => (
                <Button
                  key={boy.id}
                  variant={selectedDeliveryBoyId === boy.id ? "default" : "outline"}
                  className="w-full justify-start h-auto py-3"
                  onClick={() => setSelectedDeliveryBoyId(boy.id)}
                >
                  <Truck className="h-4 w-4 mr-2" />
                  <span className="font-medium">{boy.name}</span>
                  {selectedDeliveryBoyId === boy.id && (
                    <CheckCircle2 className="h-4 w-4 ml-auto" />
                  )}
                </Button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowDeliveryBoyDialog(false);
                  setPendingOrderForAccept(null);
                  setSelectedDeliveryBoyId("");
                  setDeliveryBoys([]);
                }}
              >
                Cancelar
              </Button>
              <Button
                onClick={async () => {
                  if (!selectedDeliveryBoyId || !pendingOrderForAccept) {
                    toast.error("Por favor, selecione um motoboy");
                    return;
                  }
                  
                  await handleAcceptAndPrintOrder(pendingOrderForAccept, selectedDeliveryBoyId);
                  
                  setShowDeliveryBoyDialog(false);
                  setPendingOrderForAccept(null);
                  setSelectedDeliveryBoyId("");
                  setDeliveryBoys([]);
                }}
                disabled={!selectedDeliveryBoyId}
              >
                <Printer className="h-4 w-4 mr-2" />
                Aceitar e Imprimir
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <AlertDialog
          open={printAfterPaymentChangeOpen}
          onOpenChange={(open) => {
            setPrintAfterPaymentChangeOpen(open);
            if (!open) setPendingPrintAfterPaymentChange(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Imprimir recibo?</AlertDialogTitle>
              <AlertDialogDescription>
                O método de pagamento foi alterado. Deseja imprimir o recibo com as informações atualizadas?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                className="bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={(e) => {
                  e.preventDefault();
                  void confirmPrintAfterPaymentMethodChange();
                }}
              >
                <Printer className="h-4 w-4 mr-2" />
                Sim, imprimir
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  };

  export default Orders;