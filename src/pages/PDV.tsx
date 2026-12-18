import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { printReceipt, ReceiptData } from "@/utils/receiptPrinter";
import { printReceiptNaBrasa } from "@/utils/receiptPrinterNaBrasa";
import { joinInstructions, parseOrderNotes, splitInstructions, withoutAddress } from "@/features/orders/orderNotes";
import { isNaBrasaName } from "@/lib/tenant";
import { computeDiscountedPrice, isPromotionActiveNow } from "@/features/pdv/promotions";
import type { Addon, AppliedPromotion, CartItem, CustomerWithGroups, Product } from "@/features/pdv/types";

import { PixPaymentModal } from "@/components/PixPaymentModal";
import { CashRequiredModal } from "@/components/CashRequiredModal";
import { generatePixQrCode } from "@/utils/pixQrCode";
import { normalizePhoneBRToE164 } from "@/utils/phoneNormalizer";
import { AddonsModal } from "@/components/AddonsModal";
import { useNavigate, useSearchParams } from "react-router-dom";
import { registerFreeDeliveryUsage } from "@/utils/freeDeliveryPromotion";
import { CreditSaleModal } from "@/components/CreditSaleModal";
import { useCreditDueDateAlerts } from "@/hooks/useCreditDueDateAlerts";
import {
  PAYMENT_METHOD_A_CONFIRMAR,
  getInitialPaymentMethodSelection,
  paymentMethodForInsert,
} from "@/utils/paymentMethod";
import { CreditDueDateAlertModal } from "@/components/CreditDueDateAlertModal";
import {
  calculateExtraSaucePrice,
  getFreeSauceCount,
  productSkipsSauceSelection,
} from "@/utils/sauceRules";
import { ProductGrid } from "@/features/pdv/ProductGrid";
import { DrinkSelectionDialog } from "@/features/pdv/DrinkSelectionDialog";
import { SauceSelectionDialog } from "@/features/pdv/SauceSelectionDialog";
import { WhatsAppOrderDialog } from "@/features/pdv/WhatsAppOrderDialog";
import { CashPaymentDialog } from "@/features/pdv/CashPaymentDialog";
import { CustomerPicker } from "@/features/pdv/CustomerPicker";
import { DeliveryOptions } from "@/features/pdv/DeliveryOptions";
import { PaymentOptions } from "@/features/pdv/PaymentOptions";
import { CartItems } from "@/features/pdv/CartItems";
import { CartTotals } from "@/features/pdv/CartTotals";
import { AppShell } from "@/components/layout/AppShell";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { HandCoins } from "lucide-react";
import { formatCurrency, parseCurrency } from "@/utils/currency";

const PDV = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [addonsCategoryId, setAddonsCategoryId] = useState<string | null>(null);
  const [combos, setCombos] = useState<any[]>([]);
  const [promotions, setPromotions] = useState<any[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [customers, setCustomers] = useState<CustomerWithGroups[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerWithGroups | null>(null);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [establishmentSettings, setEstablishmentSettings] = useState<any>({});
  const [establishmentInfo, setEstablishmentInfo] = useState<{ name: string; address?: string; phone?: string; storeNumber?: string }>({ name: '' });
  const [establishmentId, setEstablishmentId] = useState<string | null>(null);
  const [includeDelivery, setIncludeDelivery] = useState(false);
  const [freeDeliveryPromotionId, setFreeDeliveryPromotionId] = useState<string | null>(null);
  const [deliveryBoys, setDeliveryBoys] = useState<any[]>([]);
  const [selectedDeliveryBoy, setSelectedDeliveryBoy] = useState<string>("");
  const [showSauceDialog, setShowSauceDialog] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [sauceNote, setSauceNote] = useState("");
  const [selectedSauces, setSelectedSauces] = useState<string[]>([]);
  const [pendingComboAsProduct, setPendingComboAsProduct] = useState<Product | null>(null);
  const [showDrinkDialog, setShowDrinkDialog] = useState(false);
  const [selectedDrink, setSelectedDrink] = useState<Product | null>(null);
  const [showAddonsModal, setShowAddonsModal] = useState(false);
  const [pendingProduct, setPendingProduct] = useState<Product | null>(null);
  const [pendingNotes, setPendingNotes] = useState<string | undefined>(undefined);
  const [pendingSaucePrice, setPendingSaucePrice] = useState<number | undefined>(undefined);
  const [whatsappDialogOpen, setWhatsappDialogOpen] = useState(false);
  const [whatsappOrderText, setWhatsappOrderText] = useState("");
  const [whatsappSelectedCustomer, setWhatsappSelectedCustomer] = useState<CustomerWithGroups | null>(null);
  const [whatsappCustomerSearch, setWhatsappCustomerSearch] = useState("");
  const [showWhatsappCustomerDropdown, setShowWhatsappCustomerDropdown] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [useSplitPayment, setUseSplitPayment] = useState(false);
  const [paymentMethod2, setPaymentMethod2] = useState("");
  const [paymentAmount1, setPaymentAmount1] = useState("");
  const [paymentAmount2, setPaymentAmount2] = useState("");
  const [showPixModal, setShowPixModal] = useState(false);
  const [pendingOrderId, setPendingOrderId] = useState<string>("");
  const [pendingOrderAmount, setPendingOrderAmount] = useState<number>(0);
  const [pendingReceiptData, setPendingReceiptData] = useState<ReceiptData | null>(null);
  const [showCashModal, setShowCashModal] = useState(false); // Modal de pagamento em dinheiro (troco)
  const [showCashRequiredModal, setShowCashRequiredModal] = useState(false); // Modal de caixa fechado
  const [cashGiven, setCashGiven] = useState<number>(0);
  const [cashChange, setCashChange] = useState<number>(0);

  const [generalInstructions, setGeneralInstructions] = useState<string>("");
  /** Endereço, complemento e troco do pedido em edição: voltam iguais para o banco ao salvar. */
  const editingNotesHeader = useRef("");
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [editingOrderNumber, setEditingOrderNumber] = useState<string | null>(null);
  const [orderLoaded, setOrderLoaded] = useState(false);
  const [showCreditSaleModal, setShowCreditSaleModal] = useState(false);
  
  // Alertas de vencimento de fiado
  const { dueTodayOrders, hasAlerts, dismissAlert } = useCreditDueDateAlerts(establishmentId);
  const [showDueDateAlert, setShowDueDateAlert] = useState(false);

  const sauceOptions = ["Mostarda e Mel", "Bacon", "Alho", "Ervas"];

  useEffect(() => {
    let isMounted = true;
    let hasLoaded = false;

    const initializeData = async () => {
      if (hasLoaded || !isMounted) return;
      hasLoaded = true;

      await Promise.all([
        loadProducts(),
        loadCustomers()
      ]);
    };

    initializeData();

    // F9 key listener for WhatsApp order modal
    // F10 key listener for Credit sale modal
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.key === "F9") {
        e.preventDefault();
        setWhatsappDialogOpen(true);
      }
      if (e.key === "F10") {
        e.preventDefault();
        // Usar ref para obter valor atualizado do carrinho
        if (cartRef.current.length === 0) {
          toast.error("Adicione itens ao carrinho antes de fazer uma venda fiado");
          return;
        }
        setShowCreditSaleModal(true);
      }
    };

    window.addEventListener("keydown", handleKeyPress);
    return () => {
      isMounted = false;
      window.removeEventListener("keydown", handleKeyPress);
    };
  }, []);

  // Vindo de "Nova venda fiado" (página Vendas fiado): lembra como fazer
  useEffect(() => {
    if (searchParams.get("fiado") === "1") {
      toast.info("Venda fiado: adicione os produtos e clique em \"Vender fiado\" (ou F10).", { duration: 8000 });
    }
  }, [searchParams]);

  // Detectar parâmetro editOrder na URL e carregar pedido
  useEffect(() => {
    const editOrderId = searchParams.get('editOrder');
    // Aguardar produtos serem carregados antes de tentar carregar pedido
    if (editOrderId && establishmentId && !loading && products.length > 0 && !orderLoaded && editOrderId !== editingOrderId) {
      console.log('🔄 Iniciando carregamento de pedido para edição:', editOrderId);
      setOrderLoaded(true);
      setEditingOrderId(editOrderId);
      loadOrderForEditing(editOrderId);
    } else if (!editOrderId && orderLoaded) {
      // Reset quando sair do modo de edição
      setOrderLoaded(false);
      setEditingOrderId(null);
      setEditingOrderNumber(null);
    } else if (editOrderId && establishmentId && !loading && products.length === 0) {
      console.warn('⚠️ Aguardando produtos serem carregados antes de carregar pedido...');
    }
  }, [searchParams, establishmentId, loading, orderLoaded, editingOrderId, products.length]);

  // Refs para acessar valores mais recentes sem causar re-renderizações
  const showSauceDialogRef = useRef(showSauceDialog);
  const showPixModalRef = useRef(showPixModal);
  const showCashModalRef = useRef(showCashModal);
  const selectedCustomerRef = useRef(selectedCustomer);
  const paymentMethodRef = useRef(paymentMethod);
  const searchTermRef = useRef(searchTerm);
  const productsRef = useRef(products);
  const categoriesRef = useRef(categories);
  const cartRef = useRef(cart);
  const cartSectionRef = useRef<HTMLElement>(null);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  // No celular, o atalho "Ver carrinho" some quando o carrinho já está na tela
  const [cartOnScreen, setCartOnScreen] = useState(false);
  useEffect(() => {
    const section = cartSectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(([entry]) => setCartOnScreen(entry.isIntersecting), {
      rootMargin: "0px 0px -120px 0px",
    });
    observer.observe(section);
    return () => observer.disconnect();
  });

  // Atualizar refs quando valores mudam
  useEffect(() => {
    showSauceDialogRef.current = showSauceDialog;
    showPixModalRef.current = showPixModal;
    showCashModalRef.current = showCashModal;
    selectedCustomerRef.current = selectedCustomer;
    paymentMethodRef.current = paymentMethod;
    searchTermRef.current = searchTerm;
    productsRef.current = products;
    categoriesRef.current = categories;
    cartRef.current = cart;
  }, [showSauceDialog, showPixModal, showCashModal, selectedCustomer, paymentMethod, searchTerm, products, categories, cart]);

  // Atalhos com Enter: Enter no campo de busca adiciona primeiro produto; Ctrl+Enter finaliza venda
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        if (!showSauceDialogRef.current && !showPixModalRef.current && !showCashModalRef.current) {
          const total = selectedCustomerRef.current && selectedCustomerRef.current.groups.length > 0 ?
            calculateDiscountedTotal() : calculateTotal();
          if (paymentMethodRef.current === 'dinheiro') {
            setCashGiven(Number(total));
            setCashChange(0);
            setShowCashModal(true);
          } else {
            handleCheckout();
          }
        }
        return;
      }

      const active = document.activeElement as HTMLElement | null;
      const isSearchFocused = active && active.id === 'pdv-product-search';
      if (e.key === 'Enter' && isSearchFocused) {
        e.preventDefault();
        const first = getFirstMatchingProduct();
        if (first) handleProductClick(first);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []); // Sem dependências - usa refs para valores atualizados

  // Mostrar modal de alerta quando houver pedidos vencendo hoje
  useEffect(() => {
    if (hasAlerts && dueTodayOrders.length > 0) {
      setShowDueDateAlert(true);
    }
  }, [hasAlerts, dueTodayOrders]);

  // Real-time subscriptions para atualizar produtos, categorias, combos e promoções automaticamente
  useEffect(() => {
    if (!establishmentId) return;

    // Flags para evitar loops infinitos
    let isMounted = true;
    let reloadTimeouts: { [key: string]: NodeJS.Timeout | null } = {
      products: null,
      categories: null,
      combos: null,
      promotions: null,
    };

    // Função auxiliar para throttle - evita chamadas muito frequentes
    const throttleReload = (key: string, fn: () => Promise<void>, delay: number = 1000) => {
      if (reloadTimeouts[key]) {
        clearTimeout(reloadTimeouts[key]!);
      }
      reloadTimeouts[key] = setTimeout(async () => {
        if (isMounted) {
          await fn();
        }
      }, delay);
    };

    const reloadProducts = async () => {
      if (!isMounted) return;
      try {
        const { data, error } = await supabase
          .from("products")
          .select("*")
          .eq("establishment_id", establishmentId)
          .eq("active", true)
          .order("name");
        if (!error && data && isMounted) {
          // Só atualiza se os dados realmente mudaram
          setProducts(prev => {
            const prevIds = new Set(prev.map(p => p.id));
            const newIds = new Set(data.map(p => p.id));
            if (prevIds.size !== newIds.size ||
              ![...prevIds].every(id => newIds.has(id)) ||
              ![...newIds].every(id => prevIds.has(id))) {
              return data;
            }
            // Verificar se algum produto mudou
            const hasChanges = data.some(newProd => {
              const oldProd = prev.find(p => p.id === newProd.id);
              return !oldProd || JSON.stringify(oldProd) !== JSON.stringify(newProd);
            });
            return hasChanges ? data : prev;
          });
        }
      } catch (error) {
        // Error reloading products
      }
    };

    const reloadCategories = async () => {
      if (!isMounted) return;
      try {
        const { data, error } = await supabase
          .from("categories")
          .select("*")
          .eq("establishment_id", establishmentId)
          .eq("active", true)
          .order("sort_order");
        if (!error && data && isMounted) {
          setCategories(prev => {
            if (JSON.stringify(prev) === JSON.stringify(data)) {
              return prev;
            }
            return data;
          });

          // Buscar ID da categoria "Adicionais" para filtrar
          const addonsCategory = data.find(cat => cat.name === "Adicionais");
          setAddonsCategoryId(addonsCategory?.id || null);
        }
      } catch (error) {
        // Error reloading categories
      }
    };

    const reloadCombos = async () => {
      if (!isMounted) return;
      try {
        const { data, error } = await supabase
          .from("combos")
          .select("*, combo_items(product_id, quantity)")
          .eq("establishment_id", establishmentId)
          .eq("active", true)
          .order("sort_order");
        if (!error && data && isMounted) {
          setCombos(prev => {
            if (JSON.stringify(prev) === JSON.stringify(data)) {
              return prev;
            }
            return data;
          });
        }
      } catch (error) {
        // Error reloading combos
      }
    };

    const reloadPromotions = async () => {
      if (!isMounted) return;
      try {
        const { data, error } = await supabase
          .from("promotions")
          .select("*, promotion_products(product_id, fixed_price)")
          .eq("establishment_id", establishmentId)
          .eq("active", true);
        if (!error && data && isMounted) {
          setPromotions(prev => {
            if (JSON.stringify(prev) === JSON.stringify(data)) {
              return prev;
            }
            return data;
          });
        }
      } catch (error) {
        // Error reloading promotions
      }
    };

    // Channel para produtos
    const productsChannel = supabase
      .channel(`pdv-products-updates-${establishmentId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'products',
          filter: `establishment_id=eq.${establishmentId}`
        },
        () => {
          throttleReload('products', reloadProducts, 1000);
        }
      )
      .subscribe();

    // Channel para categorias
    const categoriesChannel = supabase
      .channel(`pdv-categories-updates-${establishmentId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'categories',
          filter: `establishment_id=eq.${establishmentId}`
        },
        () => {
          throttleReload('categories', reloadCategories, 1000);
        }
      )
      .subscribe();

    // Channel para combos
    const combosChannel = supabase
      .channel(`pdv-combos-updates-${establishmentId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'combos',
          filter: `establishment_id=eq.${establishmentId}`
        },
        () => {
          throttleReload('combos', reloadCombos, 1000);
        }
      )
      .subscribe();

    // Channel para promoções
    const promotionsChannel = supabase
      .channel(`pdv-promotions-updates-${establishmentId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'promotions',
          filter: `establishment_id=eq.${establishmentId}`
        },
        () => {
          throttleReload('promotions', reloadPromotions, 1000);
        }
      )
      .subscribe();

    // Channel para promotion_products
    const promotionProductsChannel = supabase
      .channel(`pdv-promotion-products-updates-${establishmentId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'promotion_products'
        },
        () => {
          throttleReload('promotions', reloadPromotions, 1000);
        }
      )
      .subscribe();

    return () => {
      isMounted = false;
      // Limpar todos os timeouts
      Object.values(reloadTimeouts).forEach(timeout => {
        if (timeout) clearTimeout(timeout);
      });
      // Remover channels
      supabase.removeChannel(productsChannel);
      supabase.removeChannel(categoriesChannel);
      supabase.removeChannel(combosChannel);
      supabase.removeChannel(promotionsChannel);
      supabase.removeChannel(promotionProductsChannel);
    };
  }, [establishmentId]);

  const getFirstMatchingProduct = (): Product | null => {
    const term = (searchTerm || '').toLowerCase();
    const list = products.filter(p => p?.name?.toLowerCase().includes(term));
    return list.length > 0 ? list[0] : null;
  };

  const loadProducts = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("establishment_id")
        .eq("user_id", session.user.id)
        .single();

      if (!profile?.establishment_id) return;
      // Só atualiza establishmentId se for diferente (evita loops)
      setEstablishmentId(prev => {
        if (prev === profile.establishment_id) {
          return prev;
        }
        return profile.establishment_id;
      });

      const [productsResult, categoriesResult, establishmentResult, combosResult, promotionsResult] = await Promise.all([
        supabase
          .from("products")
          .select("*")
          .eq("establishment_id", profile.establishment_id)
          .eq("active", true)
          .order("name"),
        supabase
          .from("categories")
          .select("*")
          .eq("establishment_id", profile.establishment_id)
          .eq("active", true)
          .order("sort_order"),
        supabase
          .from("establishments")
          .select("name, address, phone, settings")
          .eq("id", profile.establishment_id)
          .single(),
        supabase
          .from("combos")
          .select("*, combo_items(product_id, quantity)")
          .eq("establishment_id", profile.establishment_id)
          .eq("active", true)
          .order("sort_order"),
        supabase
          .from("promotions")
          .select("*, promotion_products(product_id, fixed_price)")
          .eq("establishment_id", profile.establishment_id)
          .eq("active", true)
      ]);

      if (productsResult.error) throw productsResult.error;
      if (categoriesResult.error) throw categoriesResult.error;
      if (establishmentResult.error) throw establishmentResult.error;
      if (combosResult.error) throw combosResult.error;
      if (promotionsResult.error) throw promotionsResult.error;

      setProducts(productsResult.data || []);
      setCategories(categoriesResult.data || []);
      setCombos(combosResult.data || []);
      setPromotions(promotionsResult.data || []);
      setEstablishmentSettings(establishmentResult.data?.settings || {});
      const estSettings: any = establishmentResult.data?.settings || {};
      setEstablishmentInfo({
        name: establishmentResult.data?.name || '',
        address: establishmentResult.data?.address || '',
        phone: establishmentResult.data?.phone || '',
        storeNumber: (estSettings?.store_number || estSettings?.numero || '').toString() || undefined,
      });
      const settings = establishmentResult.data?.settings as any;
      setDeliveryFee(settings?.delivery_fee || 0);
    } catch (error) {
      toast.error("Erro ao carregar produtos");
    } finally {
      setLoading(false);
    }
  };

  const loadDeliveryBoys = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("establishment_id")
        .eq("user_id", session.user.id)
        .single();

      if (!profile?.establishment_id) return;

      const { data, error } = await supabase
        .from("delivery_boys")
        .select("*")
        .eq("establishment_id", profile.establishment_id)
        .eq("active", true)
        .order("name");

      if (error) throw error;
      setDeliveryBoys(data || []);
    } catch (error) {
      // Error loading delivery boys
    }
  };

  const loadCustomers = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("establishment_id")
        .eq("user_id", session.user.id)
        .single();

      if (!profile?.establishment_id) return;

      // Load customers with their groups
      const { data: customersData } = await supabase
        .from("customers")
        .select(`
          *,
          customer_group_members(
            customer_groups(*)
          )
        `)
        .eq("establishment_id", profile.establishment_id)
        .order("name");

      // Format customers with their groups
      const formattedCustomers: CustomerWithGroups[] = customersData?.map(customer => ({
        ...customer,
        groups: customer.customer_group_members?.map((member: any) => member.customer_groups).filter(Boolean) || []
      })) || [];

      setCustomers(formattedCustomers);
    } catch (error) {
      // Error loading customers
    }
  };

  const loadOrderForEditing = async (orderId: string) => {
    try {
      setLoading(true);
      console.log('🔍 Carregando pedido para edição:', orderId);

      // Carregar pedido completo com itens
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .select(`
          *,
          order_items (
            *,
            products (
              id,
              name,
              price,
              description,
              image_url,
              category_id
            )
          )
        `)
        .eq("id", orderId)
        .single();

      if (orderError) {
        console.error('❌ Erro ao carregar pedido:', orderError);
        toast.error(`Erro ao carregar pedido: ${orderError.message}`);
        return;
      }

      if (!order) {
        console.error('❌ Pedido não encontrado');
        toast.error("Pedido não encontrado");
        return;
      }

      console.log('✅ Pedido carregado:', {
        id: order.id,
        order_number: order.order_number,
        order_items_count: order.order_items?.length || 0,
        order_items: order.order_items
      });

      // Verificar se o pedido pertence ao estabelecimento correto
      if (order.establishment_id !== establishmentId) {
        toast.error("Pedido não pertence a este estabelecimento");
        return;
      }

      // Salvar ID e número do pedido
      setEditingOrderId(order.id);
      setEditingOrderNumber(order.order_number);

      // Preencher dados do cliente
      setCustomerName(order.customer_name || "");
      setCustomerPhone(order.customer_phone || "");
      setCustomerSearch(order.customer_name || "");

      // Buscar cliente se houver telefone
      if (order.customer_phone) {
        const matchingCustomer = customers.find(c =>
          c.phone === order.customer_phone || c.name === order.customer_name
        );
        if (matchingCustomer) {
          setSelectedCustomer(matchingCustomer);
        }
      }

      // Preencher forma de pagamento
      setPaymentMethod(getInitialPaymentMethodSelection(order.payment_method) || order.payment_method || "");
      if (order.payment_method_2 != null && order.payment_method_2 !== "" && order.payment_amount_1 != null && order.payment_amount_2 != null) {
        setUseSplitPayment(true);
        setPaymentMethod2(getInitialPaymentMethodSelection(order.payment_method_2) || order.payment_method_2 || "");
        setPaymentAmount1(String(order.payment_amount_1));
        setPaymentAmount2(String(order.payment_amount_2));
      } else {
        setUseSplitPayment(false);
        setPaymentMethod2("");
        setPaymentAmount1("");
        setPaymentAmount2("");
      }

      // Preencher entrega
      const isDelivery = order.order_type === "delivery";
      setIncludeDelivery(isDelivery);
      if (isDelivery) {
        const savedDeliveryFee = Number((order as { delivery_fee?: number }).delivery_fee);
        setDeliveryFee(Number.isFinite(savedDeliveryFee) ? savedDeliveryFee : 0);
        if (order.delivery_boy_id) {
          setSelectedDeliveryBoy(order.delivery_boy_id);
          loadDeliveryBoys();
        }
      }

      // Preencher instruções gerais
      const savedNotes = splitInstructions(order.notes);
      setGeneralInstructions(savedNotes.instructions);
      editingNotesHeader.current = savedNotes.header;

      // Popular carrinho com itens do pedido
      const cartItems: CartItem[] = [];
      
      console.log('📦 Processando itens do pedido:', {
        total_items: order.order_items?.length || 0,
        items: order.order_items
      });

      if (!order.order_items || order.order_items.length === 0) {
        console.warn('⚠️ Pedido não tem itens!');
        toast.warning("Pedido não possui itens para carregar");
        setLoading(false);
        return;
      }

      for (const item of order.order_items) {
        console.log('🛒 Processando item:', {
          id: item.id,
          product_id: item.product_id,
          quantity: item.quantity,
          unit_price: item.unit_price,
          notes: item.notes,
          has_product: !!item.products
        });
        let product = item.products;
        
        // Se o relacionamento não carregou, tentar buscar o produto diretamente
        if (!product && item.product_id) {
          // Buscar produto pelo ID na lista de produtos já carregados
          product = products.find(p => p.id === item.product_id) || null;
          
          // Se não encontrou na lista, buscar no banco (incluindo inativos)
          if (!product) {
            const { data: productData } = await supabase
              .from("products")
              .select("id, name, price, description, image_url, category_id")
              .eq("id", item.product_id)
              .eq("establishment_id", establishmentId)
              .single();
            
            if (productData) {
              product = productData;
            }
          }
        }
        
        // Se ainda não encontrou, tentar buscar por nome na lista de produtos já carregados
        // (útil para pedidos do site onde o produto pode ter sido renomeado ou relacionamento quebrado)
        if (!product) {
          // Tentar buscar produto pelo nome nas notes ou usar a lista de produtos já carregados
          const itemNotes = item.notes || "";
          
          // Primeiro, tentar na lista de produtos já carregados
          if (products.length > 0 && itemNotes) {
            // Procurar produto com nome que apareça nas notes
            for (const p of products) {
              // Buscar por correspondência parcial do nome
              if (itemNotes.toLowerCase().includes(p.name.toLowerCase()) || 
                  p.name.toLowerCase().includes(itemNotes.toLowerCase().split('\n')[0].trim())) {
                product = p;
                break;
              }
            }
          }
          
          // Se ainda não encontrou, buscar no banco por nome similar
          // Primeiro tentar com produtos ativos, depois com inativos também
          if (!product && itemNotes) {
            const firstLine = itemNotes.split('\n')[0].trim();
            // Remover caracteres especiais e normalizar
            const normalizedName = firstLine.replace(/[^\w\s]/gi, '').trim();
            
            if (normalizedName) {
              // Tentar buscar produto ativo primeiro
              let { data: matchedProducts } = await supabase
                .from("products")
                .select("id, name, price, description, image_url, category_id")
                .eq("establishment_id", establishmentId)
                .eq("active", true)
                .ilike("name", `%${normalizedName}%`)
                .limit(5);
              
              // Se não encontrou ativos, buscar também inativos
              if (!matchedProducts || matchedProducts.length === 0) {
                const { data: inactiveProducts } = await supabase
                  .from("products")
                  .select("id, name, price, description, image_url, category_id")
                  .eq("establishment_id", establishmentId)
                  .ilike("name", `%${normalizedName}%`)
                  .limit(5);
                
                matchedProducts = inactiveProducts;
              }
              
              // Fazer match mais preciso: encontrar produto com nome mais similar
              if (matchedProducts && matchedProducts.length > 0) {
                // Se houver apenas um, usar ele
                if (matchedProducts.length === 1) {
                  product = matchedProducts[0];
                } else {
                  // Se houver vários, tentar encontrar o mais similar
                  const bestMatch = matchedProducts.find(p => 
                    p.name.toLowerCase() === normalizedName.toLowerCase() ||
                    normalizedName.toLowerCase().includes(p.name.toLowerCase()) ||
                    p.name.toLowerCase().includes(normalizedName.toLowerCase())
                  );
                  
                  product = bestMatch || matchedProducts[0];
                }
              }
            }
          }
        }
        
        // Se ainda não encontrou o produto, criar um produto temporário usando dados do order_item
        // Isso permite editar pedidos mesmo quando o produto foi deletado ou não existe mais
        if (!product) {
          const itemNotes = item.notes || "";
          // Tentar extrair nome do produto das notes (primeira linha geralmente tem o nome)
          let productName = itemNotes.split('\n')[0].trim();
          
          // Se não tem nome nas notes, tentar buscar na lista de produtos por preço similar
          if (!productName || productName.length < 3) {
            // Buscar produto com preço similar na lista já carregada
            const similarProduct = products.find(p => 
              Math.abs(p.price - (item.unit_price || 0)) < 0.01
            );
            
            if (similarProduct) {
              product = similarProduct;
            } else {
              productName = `Produto ${item.id.substring(0, 8)}`;
            }
          }
          
          // Se ainda não encontrou, criar produto temporário
          if (!product) {
            product = {
              id: item.product_id || `temp-${item.id}`, // Usar product_id se existir, senão criar temp
              name: productName,
              price: item.unit_price || 0,
              description: itemNotes || undefined,
              image_url: null,
              category_id: null
            };
            
            console.warn(`Produto não encontrado, criando temporário: ${productName}`, {
              order_item_id: item.id,
              product_id: item.product_id,
              unit_price: item.unit_price,
              notes: itemNotes
            });
          }
        }

        // Extrair adicionais do campo customizations
        let addons: Addon[] = [];
        if (item.customizations && typeof item.customizations === 'object') {
          const customizations = item.customizations as any;
          if (customizations.addons && Array.isArray(customizations.addons)) {
            addons = customizations.addons.map((addon: any) => ({
              id: addon.id,
              name: addon.name,
              price: addon.price || 0,
              quantity: addon.quantity || 1,
              description: undefined
            }));
          }
        }

        // Extrair informações de molhos e promoção das notes
        const notes = item.notes || "";
        let saucePrice = 0;
        let originalPrice: number | undefined = undefined;
        let promotionId: string | undefined = undefined;
        let promotionName: string | undefined = undefined;

        // Tentar extrair preço original e promoção das notes
        if (notes.includes("Promoção:")) {
          const promoMatch = notes.match(/Promoção:\s*([^(]+)(?:\(de R\$\s*([\d,\.]+)\s*por R\$\s*([\d,\.]+)\))?/);
          if (promoMatch) {
            promotionName = promoMatch[1].trim();
            if (promoMatch[2] && promoMatch[3]) {
              originalPrice = parseFloat(promoMatch[2].replace(',', '.'));
              // O preço atual já está no unit_price
            }
          }
        }

        // Calcular preço unitário base (sem adicionais e molhos)
        // O unit_price já inclui tudo, então precisamos calcular o preço base
        const addonsPrice = addons.reduce((sum, addon) => sum + (addon.price * addon.quantity), 0);
        const basePrice = item.unit_price - addonsPrice;

        // Tentar extrair preço de molhos (se houver nas notes)
        if (notes.includes("molhos") || notes.includes("Molhos:")) {
          const sauceMatch = notes.match(/\+ R\$\s*([\d,\.]+)\s*\(molhos\)/);
          if (sauceMatch) {
            saucePrice = parseFloat(sauceMatch[1].replace(',', '.'));
          }
        }

        const finalPrice = basePrice - saucePrice;

        const cartItem: CartItem = {
          id: product.id,
          name: product.name,
          price: finalPrice,
          description: product.description,
          image_url: product.image_url,
          category_id: product.category_id,
          quantity: item.quantity,
          notes: notes,
          saucePrice: saucePrice > 0 ? saucePrice : undefined,
          originalPrice: originalPrice,
          promotionId: promotionId,
          promotionName: promotionName,
          addons: addons.length > 0 ? addons : undefined
        };

        cartItems.push(cartItem);
        console.log('✅ Item adicionado ao carrinho:', {
          product_name: cartItem.name,
          quantity: cartItem.quantity,
          price: cartItem.price
        });
      }

      console.log('✅ Todos os itens processados:', {
        total_cart_items: cartItems.length,
        cart_items: cartItems.map(item => ({
          name: item.name,
          quantity: item.quantity,
          price: item.price
        }))
      });

      setCart(cartItems);
      
      if (cartItems.length === 0) {
        console.warn('⚠️ Nenhum item foi adicionado ao carrinho!');
        toast.warning("Nenhum item pôde ser carregado. Verifique os produtos do pedido.");
      } else {
        toast.success(`Pedido #${order.order_number} carregado com ${cartItems.length} item(s)`);
      }
    } catch (error: any) {
      console.error('❌ Erro ao carregar pedido para edição:', error);
      toast.error(`Erro ao carregar pedido: ${error.message || 'Erro desconhecido'}`);
    } finally {
      setLoading(false);
    }
  };

  const getFilteredCustomers = () => {
    if (!customerSearch.trim()) return [];
    return customers.filter(customer =>
      customer.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
      (customer.phone && customer.phone.includes(customerSearch))
    ).slice(0, 5);
  };

  const selectCustomer = (customer: CustomerWithGroups) => {
    setSelectedCustomer(customer);
    setCustomerName(customer.name);
    setCustomerPhone(customer.phone || "");
    setCustomerSearch(customer.name);
    setShowCustomerDropdown(false);
  };

  const getCustomerDiscount = () => {
    if (!selectedCustomer || selectedCustomer.groups.length === 0) return { percentage: 0, amount: 0 };

    // Apply the best discount available from customer groups
    let bestPercentage = 0;
    let bestAmount = 0;

    selectedCustomer.groups.forEach(group => {
      if (group.discount_percentage > bestPercentage) {
        bestPercentage = group.discount_percentage;
      }
      if (group.discount_amount > bestAmount) {
        bestAmount = group.discount_amount;
      }
    });

    return { percentage: bestPercentage, amount: bestAmount };
  };

  const calculateDiscountedTotal = () => {
    const subtotal = calculateSubtotal();
    // Se for entrega e houver promoção de frete grátis ativa, não cobrar frete
    const deliveryCost = (includeDelivery && !freeDeliveryPromotionId) ? deliveryFee : 0;
    const discount = getCustomerDiscount();

    let discountValue = 0;
    if (discount.percentage > 0) {
      discountValue = subtotal * (discount.percentage / 100);
    }
    if (discount.amount > 0) {
      discountValue = Math.max(discountValue, discount.amount);
    }

    return Math.max(0, subtotal - discountValue + deliveryCost);
  };

  const isHamburger = (product: Product | null) => {
    if (!product) return false;
    const hamburgerCategory = categories.find(cat =>
      cat.name?.toLowerCase().includes('hambúrguer') ||
      cat.name?.toLowerCase().includes('hamburger')
    );
    return product.category_id === hamburgerCategory?.id ||
      product.name.toLowerCase().includes('hambúrguer') ||
      product.name.toLowerCase().includes('hamburger');
  };

  const sauceRuleOptions = {
    establishmentName: establishmentInfo.name || "",
    isHamburger: true as boolean,
  };

  const freeSauceCountFor = (product: Product | null) =>
    getFreeSauceCount(product, {
      ...sauceRuleOptions,
      isHamburger: !!product && isHamburger(product),
    });

  const isDrink = (product: Product | null) => {
    if (!product) return false;
    const drinkCategory = categories.find(cat =>
      cat.name?.toLowerCase().includes('bebida') ||
      cat.name?.toLowerCase().includes('refri') ||
      cat.name?.toLowerCase().includes('drink')
    );
    if (drinkCategory && product.category_id === drinkCategory.id) {
      return true;
    }
    // Verificar também por nome comum de bebidas
    const drinkNames = ['refri', 'refrigerante', 'coca', 'guarana', 'pepsi', 'bebida', 'lata', 'latinha'];
    return drinkNames.some(name => product.name.toLowerCase().includes(name));
  };

  // Filtro específico para bebidas do combo: apenas refrigerantes LATA, sucos e cremes
  const isComboDrink = (product: Product | null) => {
    if (!product || !isDrink(product)) return false;

    const nameLower = product.name.toLowerCase();

    // Excluir bebidas que não devem aparecer no combo
    const excludedKeywords = [
      'dell vale',
      '2 litros',
      '2l',
      '600ml',
      '600 ml',
      'pet'
    ];

    if (excludedKeywords.some(keyword => nameLower.includes(keyword))) {
      return false;
    }

    // Incluir apenas: refrigerantes lata, sucos e cremes
    const includedKeywords = [
      'lata',
      'latinha',
      '350ml',
      '350 ml',
      'suco',
      'creme',
      'vitamina',
      'milk shake',
      'milkshake'
    ];

    return includedKeywords.some(keyword => nameLower.includes(keyword));
  };

  const checkProductHasAddons = async (product: Product): Promise<boolean> => {
    if (!establishmentId || !product.id) return false;

    try {
      const promises: Promise<any>[] = [];

      // Verificar se há adicionais associados à categoria do produto
      if (product.category_id) {
        const categoryQuery = supabase
          .from("category_addons")
          .select("addon_id, addons!inner(id, active)")
          .eq("category_id", product.category_id)
          .eq("addons.active", true)
          .limit(1);
        promises.push(categoryQuery);
      }

      // Verificar se há adicionais associados diretamente ao produto
      const productQuery = supabase
        .from("product_addons")
        .select("addon_id, addons!inner(id, active)")
        .eq("product_id", product.id)
        .eq("addons.active", true)
        .limit(1);
      promises.push(productQuery);

      const results = await Promise.all(promises);

      // Verificar se algum resultado tem dados
      for (const result of results) {
        if (result.data && result.data.length > 0) {
          return true;
        }
      }

      return false;
    } catch (error) {
      return false;
    }
  };

  const handleProductClick = async (product: Product) => {
    const productWithPromotion = applyPromotionIfAny(product);

    if (isHamburger(product)) {
      // Sempre adicionais primeiro; molhos só se o produto usar molho padrão (não baguete/smash/Nutella)
      const hasAddons = await checkProductHasAddons(product);
      if (hasAddons) {
        setPendingProduct(productWithPromotion);
        setPendingNotes(undefined);
        setPendingSaucePrice(undefined);
        setShowAddonsModal(true);
      } else if (productSkipsSauceSelection(product)) {
        addToCart(productWithPromotion);
      } else {
        setSelectedProduct(product);
        setSauceNote("");
        setSelectedSauces([]);
        setShowSauceDialog(true);
      }
    } else {
      // Para outros produtos, verificar se tem adicionais
      const hasAddons = await checkProductHasAddons(product);
      if (hasAddons) {
        setPendingProduct(productWithPromotion);
        setPendingNotes(undefined);
        setPendingSaucePrice(undefined);
        setShowAddonsModal(true);
      } else {
        addToCart(productWithPromotion);
      }
    }
  };

  const handleAddonsConfirm = (selectedAddons: Addon[]) => {
    if (!pendingProduct) return;

    if (isHamburger(pendingProduct) && productSkipsSauceSelection(pendingProduct)) {
      addToCart(pendingProduct, pendingNotes, pendingSaucePrice, selectedAddons);
      setPendingProduct(null);
      setPendingNotes(undefined);
      setPendingSaucePrice(undefined);
    } else if (isHamburger(pendingProduct)) {
      setSelectedProduct({ ...pendingProduct, addons: selectedAddons } as any);
      setSauceNote("");
      setSelectedSauces([]);
      setShowSauceDialog(true);
      setPendingProduct(null);
    } else {
      // Para produtos que não são hambúrgueres, adicionar diretamente ao carrinho
      addToCart(pendingProduct, pendingNotes, pendingSaucePrice, selectedAddons);
      setPendingProduct(null);
      setPendingNotes(undefined);
      setPendingSaucePrice(undefined);
    }
    setShowAddonsModal(false);
  };

  const addToCart = (
    product: Product | (Product & { originalPrice?: number; promotionId?: string; promotionName?: string }),
    notes?: string,
    saucePrice?: number,
    addons?: Addon[]
  ) => {
    // Criar uma chave única para o item do carrinho baseada em id, notes e adicionais
    const addonsKey = addons && addons.length > 0
      ? addons.map(a => `${a.id}-${a.quantity}`).sort().join(',')
      : '';
    const itemKey = `${product.id}-${notes || ''}-${addonsKey}`;

    setCart(prevCart => {
      const existingItem = prevCart.find(item => {
        const itemAddonsKey = item.addons && item.addons.length > 0
          ? item.addons.map(a => `${a.id}-${a.quantity}`).sort().join(',')
          : '';
        const existingKey = `${item.id}-${item.notes || ''}-${itemAddonsKey}`;
        return existingKey === itemKey;
      });

      if (existingItem) {
        return prevCart.map(item => {
          const itemAddonsKey = item.addons && item.addons.length > 0
            ? item.addons.map(a => `${a.id}-${a.quantity}`).sort().join(',')
            : '';
          const existingKey = `${item.id}-${item.notes || ''}-${itemAddonsKey}`;
          return existingKey === itemKey
            ? { ...item, quantity: item.quantity + 1 }
            : item;
        });
      }
      return [...prevCart, { ...product, quantity: 1, notes, saucePrice, addons } as CartItem];
    });
  };

  const addComboToCart = (combo: any) => {
    if (!combo?.combo_items) return;

    // Add combo as a single product with combo price
    const comboAsProduct: Product = {
      id: combo.id,
      name: combo.name,
      price: combo.price,
      description: combo.description || `Combo: ${combo.combo_items.map((ci: any) => {
        const prod = products.find(p => p.id === ci.product_id);
        return prod ? `${ci.quantity}x ${prod.name}` : '';
      }).filter(Boolean).join(', ')}`,
      image_url: combo.image_url,
    };

    // Verifica se o combo possui um hambúrguer entre seus itens
    const burgerInCombo: Product | undefined = combo.combo_items
      .map((ci: any) => products.find(p => p.id === ci.product_id))
      .find((p: Product | undefined) => !!p && isHamburger(p));

    // Verifica se o combo possui uma bebida entre seus itens
    const drinkComboItem = combo.combo_items
      .find((ci: any) => {
        const prod = products.find(p => p.id === ci.product_id);
        return prod && isDrink(prod);
      });

    if (burgerInCombo && drinkComboItem) {
      // Se tem hambúrguer E bebida: primeiro escolher bebida, depois molho
      setPendingComboAsProduct(comboAsProduct);
      setShowDrinkDialog(true);
    } else if (burgerInCombo) {
      // Se tem apenas hambúrguer: abrir diálogo de molhos
      setSelectedProduct(burgerInCombo);
      setSauceNote("");
      setSelectedSauces([]);
      setPendingComboAsProduct(comboAsProduct);
      setShowSauceDialog(true);
    } else if (drinkComboItem) {
      // Se tem apenas bebida: abrir diálogo de seleção de bebida
      setPendingComboAsProduct(comboAsProduct);
      setShowDrinkDialog(true);
    } else {
      // Se não tem nem hambúrguer nem bebida: adicionar direto
      addToCart(applyPromotionIfAny(comboAsProduct), `Combo`);
      toast.success(`Combo "${combo.name}" adicionado ao carrinho`);
    }
  };

  const calculateSaucePrice = (product: Product, selectedSauces: string[]) =>
    calculateExtraSaucePrice(product, selectedSauces.length, {
      establishmentName: establishmentInfo.name || "",
      isHamburger: isHamburger(product),
    });

  const handleSauceToggle = (sauce: string, checked: boolean) => {
    if (checked) {
      setSelectedSauces(prev => [...prev, sauce]);
    } else {
      setSelectedSauces(prev => prev.filter(s => s !== sauce));
    }
  };

  const handleDrinkConfirm = () => {
    if (!selectedDrink || !pendingComboAsProduct) return;

    const drinkNote = `Bebida: ${selectedDrink.name}`;

    // Verifica se o combo também tem hambúrguer (depois de escolher bebida, vai para molhos)
    const comboWithDrink = combos.find(c => c.id === pendingComboAsProduct.id);
    if (comboWithDrink) {
      const burgerInCombo: Product | undefined = comboWithDrink.combo_items
        .map((ci: any) => products.find(p => p.id === ci.product_id))
        .find((p: Product | undefined) => !!p && isHamburger(p));

      if (burgerInCombo) {
        // Tem hambúrguer: guardar a bebida e abrir diálogo de molhos
        setSelectedProduct(burgerInCombo);
        setSauceNote("");
        setSelectedSauces([]);
        // Atualizar notes do combo pendente com a bebida escolhida
        setPendingComboAsProduct({
          ...pendingComboAsProduct,
          description: drinkNote
        });
        setShowDrinkDialog(false);
        setShowSauceDialog(true);
        return;
      }
    }

    // Se não tem hambúrguer: adicionar combo com bebida escolhida
    addToCart(applyPromotionIfAny(pendingComboAsProduct), `Combo - ${drinkNote}`);
    toast.success(`Combo "${pendingComboAsProduct.name}" adicionado ao carrinho`);

    setShowDrinkDialog(false);
    setSelectedDrink(null);
    setPendingComboAsProduct(null);
  };

  const handleSauceConfirm = () => {
    if (!selectedProduct) return;
    const saucePrice = calculateSaucePrice(selectedProduct, selectedSauces);
    const sauceNames = selectedSauces.length > 0 ? selectedSauces.join(", ") : "Sem molho";

    // Verifica se tem bebida escolhida no combo pendente
    let notes = sauceNote ? `Molhos: ${sauceNames}. Obs: ${sauceNote}` : `Molhos: ${sauceNames}`;
    if (pendingComboAsProduct?.description?.includes('Bebida:')) {
      notes = `${pendingComboAsProduct.description} - ${notes}`;
    }

    // Verificar se há adicionais salvos no selectedProduct ou pendingProduct
    const addons = (selectedProduct as any).addons || (pendingProduct as any)?.addons;

    if (pendingComboAsProduct) {
      // Aplicar molhos sobre o combo (cobrando extras no combo)
      addToCart(applyPromotionIfAny(pendingComboAsProduct), `Combo - ${notes}`, saucePrice, addons);
      setPendingComboAsProduct(null);
    } else {
      // Fluxo original para hambúrguer avulso
      addToCart(applyPromotionIfAny(selectedProduct), notes, saucePrice, addons);
    }

    // Limpar adicionais dos produtos pendentes
    if ((selectedProduct as any).addons) {
      delete (selectedProduct as any).addons;
    }
    if ((pendingProduct as any)?.addons) {
      setPendingProduct(null);
    }

    setShowSauceDialog(false);
    setSelectedProduct(null);
    setSauceNote("");
    setSelectedSauces([]);
  };

  const updateQuantity = (productId: string, notes: string | undefined, quantity: number, addons?: Addon[]) => {
    if (quantity <= 0) {
      removeFromCart(productId, notes, addons);
      return;
    }

    // Criar chave única baseada em id, notes e adicionais
    const addonsKey = addons && addons.length > 0
      ? addons.map(a => `${a.id}-${a.quantity}`).sort().join(',')
      : '';
    const itemKey = `${productId}-${notes || ''}-${addonsKey}`;

    setCart(prevCart =>
      prevCart.map(item => {
        const itemAddonsKey = item.addons && item.addons.length > 0
          ? item.addons.map(a => `${a.id}-${a.quantity}`).sort().join(',')
          : '';
        const existingKey = `${item.id}-${item.notes || ''}-${itemAddonsKey}`;
        return existingKey === itemKey ? { ...item, quantity } : item;
      })
    );
  };

  const removeFromCart = (productId: string, notes?: string, addons?: Addon[]) => {
    const addonsKey = addons && addons.length > 0
      ? addons.map(a => `${a.id}-${a.quantity}`).sort().join(',')
      : '';
    const itemKey = `${productId}-${notes || ''}-${addonsKey}`;

    setCart(prevCart => {
      return prevCart.filter(item => {
        const itemAddonsKey = item.addons && item.addons.length > 0
          ? item.addons.map(a => `${a.id}-${a.quantity}`).sort().join(',')
          : '';
        const existingKey = `${item.id}-${item.notes || ''}-${itemAddonsKey}`;
        return existingKey !== itemKey;
      });
    });
  };

  const calculateSubtotal = () => {
    return cart.reduce((total, item) => {
      const itemPrice = item.price + (item.saucePrice || 0);
      // Adicionar preço dos adicionais
      const addonsPrice = item.addons?.reduce((addonTotal, addon) => {
        return addonTotal + (addon.price * addon.quantity);
      }, 0) || 0;
      return total + ((itemPrice + addonsPrice) * item.quantity);
    }, 0);
  };

  const calculateTotal = () => {
    const subtotal = calculateSubtotal();
    // Se for entrega e houver promoção de frete grátis ativa, não cobrar frete
    const finalDeliveryFee = (includeDelivery && !freeDeliveryPromotionId) ? deliveryFee : 0;
    return subtotal + finalDeliveryFee;
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.error("Carrinho vazio");
      return;
    }

    // Calcular o total antes das validações de pagamento
    const subtotal = calculateSubtotal();
    const finalDeliveryFee = (includeDelivery && !freeDeliveryPromotionId) ? deliveryFee : 0;
    const finalTotal = selectedCustomer && selectedCustomer.groups.length > 0 ?
      calculateDiscountedTotal() : calculateTotal();

    if (useSplitPayment) {
      // Validação para pagamento dividido: ambas as formas devem estar selecionadas
      // Se paymentMethod estiver vazio, usar "dinheiro" como padrão (já que é o primeiro no select)
      // e garantir que o estado seja atualizado
      const firstPaymentMethod = paymentMethod || "dinheiro";
      if (!firstPaymentMethod || firstPaymentMethod === "") {
        toast.error("Selecione a primeira forma de pagamento");
        return;
      }
      if (!paymentMethod2) {
        toast.error("Selecione a segunda forma de pagamento");
        return;
      }
      const amount1 = parseCurrency(paymentAmount1);
      const amount2 = parseCurrency(paymentAmount2);
      const sum = amount1 + amount2;
      const diff = Math.abs(sum - finalTotal);
      if (diff > 0.01) {
        toast.error(`A soma dos valores (R$ ${sum.toFixed(2)}) deve ser igual ao total (R$ ${finalTotal.toFixed(2)})`);
        return;
      }
      if (amount1 <= 0 || amount2 <= 0) {
        toast.error("Informe os valores de cada forma de pagamento");
        return;
      }
    } else {
      // Validação para pagamento único: apenas a primeira forma deve estar selecionada
      if (!paymentMethod) {
        toast.error("Selecione uma forma de pagamento");
        return;
      }
    }

    try {
      // Get current user session
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Usuário não autenticado");
        return;
      }

      // Get user profile to get establishment_id
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("establishment_id")
        .eq("user_id", session.user.id)
        .single();

      if (profileError || !profile?.establishment_id) {
        toast.error("Estabelecimento não encontrado");
        return;
      }

      // Verificar se há caixa aberto (exigir caixa aberto para vender)
      const { data: hasSession, error: cashSessionError } = await supabase.rpc(
        "has_open_cash_session",
        { p_establishment_id: profile.establishment_id }
      );

      if (cashSessionError || !hasSession) {
        setShowCashRequiredModal(true);
        return;
      }

      // subtotal, finalDeliveryFee e finalTotal já foram calculados acima
      const discountAmount = selectedCustomer && selectedCustomer.groups.length > 0 ?
        (subtotal + finalDeliveryFee - finalTotal) : 0;

      // Verificar se é PIX para abrir modal informativo (mas pagamento já é considerado efetuado)
      const isPix = paymentMethod === "pix";

      // Preparar notes com instruções gerais se houver
      const savedHeader = editingOrderId ? editingNotesHeader.current : "";
      const notesHeader = includeDelivery ? savedHeader : withoutAddress(savedHeader);
      const orderNotes = joinInstructions(notesHeader, generalInstructions);
      const headerInfo = parseOrderNotes(notesHeader);

      let order: any;
      let orderNumber: string;

      // Se estiver editando um pedido existente
      if (editingOrderId && editingOrderNumber) {
        orderNumber = editingOrderNumber;

        // Atualizar pedido existente
        const updatePayload: Record<string, unknown> = {
          customer_name: customerName || "Cliente Balcão",
          customer_phone: customerPhone,
          order_type: includeDelivery ? "delivery" : "balcao",
          delivery_boy_id: includeDelivery && selectedDeliveryBoy ? selectedDeliveryBoy : null,
          payment_method: paymentMethodForInsert(
            useSplitPayment ? (paymentMethod || "dinheiro") : paymentMethod
          ),
          subtotal: subtotal,
          discount_amount: discountAmount,
          delivery_fee: finalDeliveryFee,
          total_amount: finalTotal,
          notes: orderNotes,
          free_delivery_promotion_id: freeDeliveryPromotionId || null
        };
        if (useSplitPayment) {
          const amount1 = parseCurrency(paymentAmount1);
          const amount2 = parseCurrency(paymentAmount2);
          updatePayload.payment_method_2 = paymentMethodForInsert(paymentMethod2);
          updatePayload.payment_amount_1 = amount1;
          updatePayload.payment_amount_2 = amount2;
        } else {
          updatePayload.payment_method_2 = null;
          updatePayload.payment_amount_1 = null;
          updatePayload.payment_amount_2 = null;
        }
        const { data: updatedOrder, error: orderError } = await supabase
          .from("orders")
          .update(updatePayload)
          .eq("id", editingOrderId)
          .select()
          .single();

        if (orderError) throw orderError;
        order = updatedOrder;

        // Deletar itens antigos do pedido
        const { error: deleteItemsError } = await supabase
          .from("order_items")
          .delete()
          .eq("order_id", editingOrderId);

        if (deleteItemsError) throw deleteItemsError;
      } else {
        // Gerar número de pedido sequencial (#00001, #00002, etc) para novo pedido
        const { data: newOrderNumber, error: orderNumberError } = await supabase.rpc(
          "get_next_order_number",
          { p_establishment_id: profile.establishment_id }
        );

        if (orderNumberError || !newOrderNumber) {
          toast.error("Erro ao gerar número do pedido");
          return;
        }
        orderNumber = newOrderNumber;

        const insertPayload: Record<string, unknown> = {
          establishment_id: profile.establishment_id,
          order_number: orderNumber,
          customer_name: customerName || "Cliente Balcão",
          customer_phone: customerPhone,
          order_type: includeDelivery ? "delivery" : "balcao",
          delivery_boy_id: includeDelivery && selectedDeliveryBoy ? selectedDeliveryBoy : null,
          status: "pending",
          payment_status: "paid",
          payment_method: paymentMethodForInsert(
            useSplitPayment ? (paymentMethod || "dinheiro") : paymentMethod
          ),
          subtotal: subtotal,
          discount_amount: discountAmount,
          delivery_fee: finalDeliveryFee,
          total_amount: finalTotal,
          notes: orderNotes,
          free_delivery_promotion_id: freeDeliveryPromotionId || null
        };
        if (useSplitPayment) {
          const amount1 = parseCurrency(paymentAmount1);
          const amount2 = parseCurrency(paymentAmount2);
          insertPayload.payment_method_2 = paymentMethodForInsert(paymentMethod2);
          insertPayload.payment_amount_1 = amount1;
          insertPayload.payment_amount_2 = amount2;
        }
        const { data: newOrder, error: orderError } = await supabase
          .from("orders")
          .insert(insertPayload)
          .select()
          .single();

        if (orderError) throw orderError;
        order = newOrder;
      }

      // Create order items (resolve product_id for combos)
      const itemsToInsert = await Promise.all(
        cart.map(async (item) => {
          let productId = item.id;

          // If this cart item is a combo, ensure there's a product (is_combo=true) to reference
          const isComboItem = combos.some((c) => c.id === item.id);

          if (isComboItem) {
            // Try to find an existing product that represents this combo (by name and is_combo=true)
            const existingComboProduct = (products as any[]).find(
              (p: any) => p?.is_combo && p?.name === item.name
            );

            if (existingComboProduct) {
              productId = existingComboProduct.id;
            } else {
              // Create a combo product on the fly for referential integrity
              const { data: newProduct, error: newProductError } = await supabase
                .from("products")
                .insert({
                  establishment_id: profile.establishment_id,
                  name: item.name,
                  description: "Combo",
                  is_combo: true,
                  active: true,
                  price: item.price,
                } as any)
                .select()
                .single();

              if (newProductError) throw newProductError;
              productId = (newProduct as any).id;
            }
          }

          // Calcular preço dos adicionais
          const addonsPrice = item.addons?.reduce((sum, addon) => sum + (addon.price * addon.quantity), 0) || 0;
          const unitPrice = item.price + (item.saucePrice || 0) + addonsPrice;

          // Preparar customizations com adicionais
          const customizations: any = {};
          if (item.addons && item.addons.length > 0) {
            customizations.addons = item.addons.map(addon => ({
              id: addon.id,
              name: addon.name,
              quantity: addon.quantity,
              price: addon.price
            }));
          }

          // Preparar notes incluindo adicionais
          let notes = item.notes || '';
          if (item.addons && item.addons.length > 0) {
            const addonsText = item.addons.map(a => `${a.quantity}x ${a.name}`).join(', ');
            notes = notes ? `${notes} | Adicionais: ${addonsText}` : `Adicionais: ${addonsText}`;
          }
          if (item.promotionName) {
            notes = `${notes ? notes + ' | ' : ''}Promoção: ${item.promotionName}${item.originalPrice ? ` (de R$ ${Number(item.originalPrice).toFixed(2)} por R$ ${Number(item.price).toFixed(2)})` : ''}`;
          }

          return {
            order_id: order.id,
            product_id: productId,
            quantity: item.quantity,
            unit_price: unitPrice,
            total_price: unitPrice * item.quantity,
            notes: notes || null,
            customizations: Object.keys(customizations).length > 0 ? customizations : null,
            promotion_id: item.promotionId || null,
            original_price: item.originalPrice || null,
          };
        })
      );

      const { error: itemsError } = await supabase
        .from("order_items")
        .insert(itemsToInsert);

      if (itemsError) throw itemsError;

      // Abater estoque de ingredientes automaticamente
      try {
        const { data: stockResult, error: stockError } = await supabase.rpc(
          'apply_stock_deduction_for_order',
          {
            p_establishment_id: profile.establishment_id,
            p_order_id: order.id
          }
        );

        if (stockError) {
          // Erro ao abater estoque mas não interrompe a venda
        } else if (stockResult && !stockResult.success) {
          // Avisos no abatimento de estoque mas não bloqueia a venda
        }
      } catch (stockErr) {
        // Não bloquear a venda se houver erro no estoque
      }

      // Se for PIX, buscar dados do PIX e gerar QR code
      let pixQrCode: string | undefined;
      let pixKey: string | undefined;
      let pixKeyType: string | undefined;

      if (isPix) {
        try {
          const { data: establishment } = await supabase
            .from('establishments')
            .select('pix_key_value, pix_key_type, pix_holder_name')
            .eq('id', profile.establishment_id)
            .single();

          if (establishment?.pix_key_value) {
            // Normalizar chave PIX se for telefone
            // Normalizar chave PIX se for telefone
            let normalizedPixKey = establishment.pix_key_value;
            // Verificar case-insensitive e garantir normalização para vários termos
            const type = establishment.pix_key_type?.toLowerCase().trim() || '';
            if (['phone', 'celular', 'telefone', 'tel'].includes(type) && normalizedPixKey) {
              // Sempre normalizar para garantir apenas dígitos (remove formatação e garante +55)
              const normalized = normalizePhoneBRToE164(normalizedPixKey);
              if (normalized) {
                normalizedPixKey = `+${normalized}`;
              }
            }
            pixKey = normalizedPixKey;
            pixKeyType = establishment.pix_key_type;
            const holderName = establishment.pix_holder_name || establishmentInfo.name || 'Estabelecimento';
            pixQrCode = await generatePixQrCode(normalizedPixKey, holderName, finalTotal);
          } else {
            toast.error('Chave PIX não configurada. Configure em Configurações > PIX');
          }
        } catch (error: any) {
          toast.error('Erro ao gerar QR code PIX');
        }
      }

      // Prepare receipt data
      const receiptData: ReceiptData = {
        orderNumber: orderNumber,
        customerName: customerName || "Cliente Balcão",
        customerPhone: customerPhone,
        customerAddress:
          [headerInfo?.address, headerInfo?.complement].filter(Boolean).join(", ") || selectedCustomer?.address,
        items: cart.map(item => {
          // Incluir adicionais nas notes
          let notes = item.notes || '';
          
          // Adicionar hífen em Molhos e Trio para melhor visibilidade
          if (notes.includes('Molhos:')) {
            notes = notes.replace('Molhos:', '-Molhos:');
          }
          if (notes.includes('Trio:') || notes.includes('Bebida:')) {
             notes = notes.replace(/Trio:/g, '- Trio:').replace(/Bebida:/g, '- Trio:');
          }

          if (item.addons && item.addons.length > 0) {
            // Format addons with hyphens and newlines for better visibility - cada adicional em uma linha separada
            const addonsText = item.addons.map(a => `-${a.quantity}x ${a.name} (R$ ${(a.price * a.quantity).toFixed(2).replace('.', ',')})`).join('\n');
            notes = notes ? `${notes}\nAdicionais:\n${addonsText}` : `Adicionais:\n${addonsText}`;
          }
          if (item.promotionName) {
            notes = `${notes ? notes + ' | ' : ''}Promoção: ${item.promotionName}${item.originalPrice ? ` (de R$ ${Number(item.originalPrice).toFixed(2)} por R$ ${Number(item.price).toFixed(2)})` : ''}`;
          }

          // Calcular preço total incluindo adicionais
          const addonsPrice = item.addons?.reduce((sum, addon) => sum + (addon.price * addon.quantity), 0) || 0;
          const unitPrice = item.price + (item.saucePrice || 0) + addonsPrice;

          return {
            name: item.name,
            quantity: item.quantity,
            unitPrice: unitPrice,
            totalPrice: unitPrice * item.quantity,
            notes: notes || undefined
          };
        }),
        subtotal: subtotal,
        discountAmount: discountAmount,
        deliveryFee: finalDeliveryFee,
        totalAmount: finalTotal,
        establishmentName: `${establishmentInfo.name || ''}${establishmentInfo.storeNumber ? ' - ' + establishmentInfo.storeNumber : ''}`,
        establishmentAddress: establishmentInfo.address,
        establishmentPhone: establishmentInfo.phone,
        paymentMethod: paymentMethod,
        paymentMethod2: useSplitPayment ? paymentMethod2 : undefined,
        paymentAmount1: useSplitPayment ? (parseCurrency(paymentAmount1)) : undefined,
        paymentAmount2: useSplitPayment ? (parseCurrency(paymentAmount2)) : undefined,
        orderType: includeDelivery ? "delivery" : "balcao",
        cashGiven: !useSplitPayment && paymentMethod === 'dinheiro' ? cashGiven : undefined,
        cashChange: !useSplitPayment && paymentMethod === 'dinheiro' ? Math.max(0, Number(cashGiven) - Number(finalTotal)) : undefined,
        generalInstructions: generalInstructions.trim() || undefined,
        pixQrCode: pixQrCode,
        pixKey: pixKey,
        pixKeyType: pixKeyType,
        createdAt: new Date().toISOString()
      };

      // Registrar uso da promoção de frete grátis se aplicável
      if (freeDeliveryPromotionId && order?.id) {
        await registerFreeDeliveryUsage(order.id, freeDeliveryPromotionId);
      }

      // Cupom no layout Na Brasa quando for o estabelecimento (mesmo padrão do site)
      const printFn = isNaBrasaName(establishmentInfo.name)
        ? printReceiptNaBrasa
        : printReceipt;
      await printFn(receiptData);

      // Clear cart and customer info
      setCart([]);
      setCustomerName("");
      setCustomerPhone("");
      setCustomerSearch("");
      setSelectedCustomer(null);
      setDeliveryFee((establishmentSettings as any)?.delivery_fee || 0);
      setIncludeDelivery(false);
      setFreeDeliveryPromotionId(null);
      setSelectedDeliveryBoy("");
      setPaymentMethod("");
      setUseSplitPayment(false);
      setPaymentMethod2("");
      setPaymentAmount1("");
      setPaymentAmount2("");
      setGeneralInstructions("");

      // Limpar estados de edição
      if (editingOrderId) {
        setEditingOrderId(null);
        setEditingOrderNumber(null);
        setOrderLoaded(false);
        // Remover parâmetro da URL
        navigate('/pdv', { replace: true });
        toast.success(`Pedido #${orderNumber} editado com sucesso!`);
      } else {
        toast.success(`Venda finalizada! Pedido: ${orderNumber}`);
      }
    } catch (error) {
      toast.error("Erro ao finalizar venda");
    }
  };

  const handleCreditSaleConfirm = async (data: {
    customerId: string | null;
    customerName: string;
    customerPhone: string | null;
    dueDate: string;
    interestRate: number;
  }) => {
    if (cart.length === 0) {
      toast.error("Carrinho vazio");
      return;
    }

    try {
      // Get current user session
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Usuário não autenticado");
        return;
      }

      // Get user profile to get establishment_id
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("establishment_id")
        .eq("user_id", session.user.id)
        .single();

      if (profileError || !profile?.establishment_id) {
        toast.error("Estabelecimento não encontrado");
        return;
      }

      const subtotal = calculateSubtotal();
      const finalDeliveryFee = (includeDelivery && !freeDeliveryPromotionId) ? deliveryFee : 0;
      const finalTotal = selectedCustomer && selectedCustomer.groups.length > 0 ?
        calculateDiscountedTotal() : calculateTotal();
      const discountAmount = selectedCustomer && selectedCustomer.groups.length > 0 ?
        (subtotal + finalDeliveryFee - finalTotal) : 0;

      // Preparar notes com instruções gerais se houver
      const orderNotes = joinInstructions("", generalInstructions);

      // Gerar número de pedido sequencial
      const { data: newOrderNumber, error: orderNumberError } = await supabase.rpc(
        "get_next_order_number",
        { p_establishment_id: profile.establishment_id }
      );

      if (orderNumberError || !newOrderNumber) {
        toast.error("Erro ao gerar número do pedido");
        return;
      }

      // Criar novo pedido fiado
      const { data: newOrder, error: orderError } = await supabase
        .from("orders")
        .insert({
          establishment_id: profile.establishment_id,
          order_number: newOrderNumber,
          customer_id: data.customerId,
          customer_name: data.customerName,
          customer_phone: data.customerPhone,
          order_type: includeDelivery ? "delivery" : "balcao",
          delivery_boy_id: includeDelivery && selectedDeliveryBoy ? selectedDeliveryBoy : null,
          status: "pending",
          payment_status: "pending", // Fiado não é pago ainda
          payment_method: PAYMENT_METHOD_A_CONFIRMAR,
          subtotal: subtotal,
          discount_amount: discountAmount,
          delivery_fee: finalDeliveryFee,
          total_amount: finalTotal,
          notes: orderNotes,
          free_delivery_promotion_id: freeDeliveryPromotionId || null,
          // Campos de fiado
          is_credit_sale: true,
          credit_due_date: data.dueDate,
          credit_interest_rate_per_day: data.interestRate,
          credit_total_with_interest: finalTotal
        })
        .select()
        .single();

      if (orderError) throw orderError;

      // Create order items (mesma lógica do handleCheckout)
      const itemsToInsert = await Promise.all(
        cart.map(async (item) => {
          let productId = item.id;

          const isComboItem = combos.some((c) => c.id === item.id);

          if (isComboItem) {
            const existingComboProduct = (products as any[]).find(
              (p: any) => p?.is_combo && p?.name === item.name
            );

            if (existingComboProduct) {
              productId = existingComboProduct.id;
            } else {
              const { data: newProduct, error: newProductError } = await supabase
                .from("products")
                .insert({
                  establishment_id: profile.establishment_id,
                  name: item.name,
                  description: "Combo",
                  is_combo: true,
                  active: true,
                  price: item.price,
                } as any)
                .select()
                .single();

              if (newProductError) throw newProductError;
              productId = (newProduct as any).id;
            }
          }

          const addonsPrice = item.addons?.reduce((sum, addon) => sum + (addon.price * addon.quantity), 0) || 0;
          const unitPrice = item.price + (item.saucePrice || 0) + addonsPrice;

          const customizations: any = {};
          if (item.addons && item.addons.length > 0) {
            customizations.addons = item.addons.map(addon => ({
              id: addon.id,
              name: addon.name,
              quantity: addon.quantity,
              price: addon.price
            }));
          }

          let notes = item.notes || '';
          if (item.addons && item.addons.length > 0) {
            const addonsText = item.addons.map(a => `${a.quantity}x ${a.name}`).join(', ');
            notes = notes ? `${notes} | Adicionais: ${addonsText}` : `Adicionais: ${addonsText}`;
          }
          if (item.promotionName) {
            notes = `${notes ? notes + ' | ' : ''}Promoção: ${item.promotionName}${item.originalPrice ? ` (de R$ ${Number(item.originalPrice).toFixed(2)} por R$ ${Number(item.price).toFixed(2)})` : ''}`;
          }

          return {
            order_id: newOrder.id,
            product_id: productId,
            quantity: item.quantity,
            unit_price: unitPrice,
            total_price: unitPrice * item.quantity,
            notes: notes || null,
            customizations: Object.keys(customizations).length > 0 ? customizations : null,
            promotion_id: item.promotionId || null,
            original_price: item.originalPrice || null,
          };
        })
      );

      const { error: itemsError } = await supabase
        .from("order_items")
        .insert(itemsToInsert);

      if (itemsError) throw itemsError;

      // Abater estoque de ingredientes automaticamente
      try {
        const { data: stockResult, error: stockError } = await supabase.rpc(
          'apply_stock_deduction_for_order',
          {
            p_establishment_id: profile.establishment_id,
            p_order_id: newOrder.id
          }
        );

        if (stockError) {
          // Erro ao abater estoque mas não interrompe a venda
        } else if (stockResult && !stockResult.success) {
          // Avisos no abatimento de estoque mas não bloqueia a venda
        }
      } catch (stockErr) {
        // Não bloquear a venda se houver erro no estoque
      }

      // Registrar uso da promoção de frete grátis se aplicável
      if (freeDeliveryPromotionId && newOrder?.id) {
        await registerFreeDeliveryUsage(newOrder.id, freeDeliveryPromotionId);
      }

      // Limpar carrinho e dados
      setCart([]);
      setCustomerName("");
      setCustomerPhone("");
      setCustomerSearch("");
      setSelectedCustomer(null);
      setDeliveryFee((establishmentSettings as any)?.delivery_fee || 0);
      setIncludeDelivery(false);
      setFreeDeliveryPromotionId(null);
      setSelectedDeliveryBoy("");
      setPaymentMethod("");
      setGeneralInstructions("");

      toast.success(`Venda fiado finalizada! Pedido: ${newOrderNumber}`);
    } catch (error) {
      console.error("Erro ao finalizar venda fiado:", error);
      toast.error("Erro ao finalizar venda fiado");
      throw error;
    }
  };

  const handlePixPaymentConfirmed = async () => {
    // Imprimir comanda após confirmação do PIX
    if (pendingReceiptData) {
      const printFn = isNaBrasaName(establishmentInfo.name)
        ? printReceiptNaBrasa
        : printReceipt;
      await printFn(pendingReceiptData);
    }

    const wasEditing = !!editingOrderId;
    const orderNum = editingOrderNumber;

    // Limpar carrinho e dados do cliente
    setCart([]);
    setCustomerName("");
    setCustomerPhone("");
    setCustomerSearch("");
    setSelectedCustomer(null);
    setDeliveryFee((establishmentSettings as any)?.delivery_fee || 0);
    setIncludeDelivery(false);
    setFreeDeliveryPromotionId(null);
    setSelectedDeliveryBoy("");
    setPaymentMethod("");
    setGeneralInstructions("");
    setPendingOrderId("");
    setPendingOrderAmount(0);
    setPendingReceiptData(null);
    setShowPixModal(false);

    // Limpar estados de edição
    if (wasEditing) {
      setEditingOrderId(null);
      setEditingOrderNumber(null);
      setOrderLoaded(false);
      // Remover parâmetro da URL
      navigate('/pdv', { replace: true });
      toast.success(`Pedido #${orderNum} editado com sucesso!`);
    }
  };

  const getProductsByCategory = () => {
    // Filtrar produtos que são combos (is_combo: true) e adicionais - eles aparecem em seções separadas
    const filteredProducts = products.filter(product =>
      product?.name?.toLowerCase().includes(searchTerm.toLowerCase()) &&
      !(product as any)?.is_combo && // Excluir produtos que são combos
      !(addonsCategoryId && product.category_id === addonsCategoryId) // Excluir produtos da categoria "Adicionais"
    );

    // Agrupa por category_id (sem fuzzy match por nome — evita ordem errada e colisões)
    const byCategoryId: Record<string, Product[]> = {};
    filteredProducts.forEach(product => {
      const cid = product.category_id;
      if (!cid) {
        if (!byCategoryId.__outros__) byCategoryId.__outros__ = [];
        byCategoryId.__outros__.push(product);
        return;
      }
      const category = categories.find(cat => cat.id === cid);
      if (!category) {
        if (!byCategoryId.__outros__) byCategoryId.__outros__ = [];
        byCategoryId.__outros__.push(product);
        return;
      }
      if (!byCategoryId[cid]) byCategoryId[cid] = [];
      byCategoryId[cid].push(product);
    });

    const finalOrganized: { [key: string]: Product[] } = {};

    const sortedWithProducts = [...categories]
      .filter(cat => (byCategoryId[cat.id]?.length ?? 0) > 0)
      .sort((a, b) => {
        const ao = a.sort_order ?? 0;
        const bo = b.sort_order ?? 0;
        if (ao !== bo) return ao - bo;
        return (a.name || "").localeCompare(b.name || "", "pt-BR");
      });
    sortedWithProducts.forEach(cat => {
      const list = byCategoryId[cat.id];
      if (list?.length) {
        finalOrganized[cat.name] = list;
      }
    });

    if (byCategoryId.__outros__?.length) {
      finalOrganized["OUTROS"] = byCategoryId.__outros__;
    }

    return finalOrganized;
  };

  const parseWhatsAppOrder = (text: string) => {
    const lines = text.split('\n').filter(line => line.trim());
    const items: Array<{ name: string; quantity: number; price: number; notes?: string }> = [];
    let total = 0;
    let deliveryFee = 0;
    let paymentMethod = "";
    let orderType = "balcao";

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      // Parse items (format: 1x Item Name - R$ 23.00)
      const itemMatch = line.match(/^(\d+)x\s+(.+?)\s+-.*?R\$\s*([\d,\.]+)$/);
      if (itemMatch) {
        const quantity = parseInt(itemMatch[1]);
        const name = itemMatch[2].trim();
        const price = parseFloat(itemMatch[3].replace(',', '.'));

        // Check next line for notes (Molhos, Observações, etc)
        let notes = "";
        if (i + 1 < lines.length && lines[i + 1].trim().includes(':')) {
          notes = lines[i + 1].trim();
          i++; // Skip next line as we've processed it
        }

        items.push({ name, quantity, price, notes });
      }

      // Parse total
      const totalMatch = line.match(/^Total:\s*R\$\s*([\d,\.]+)$/);
      if (totalMatch) {
        total = parseFloat(totalMatch[1].replace(',', '.'));
      }

      // Parse delivery type
      if (line.includes('Forma de entrega:')) {
        if (line.toLowerCase().includes('entrega') || line.toLowerCase().includes('delivery')) {
          orderType = "delivery";
        } else {
          orderType = "balcao";
        }
      }

      // Parse payment method
      if (line.includes('Forma de pagamento:')) {
        paymentMethod = line.split(':')[1]?.trim() || "";
      }
    }

    return { items, total, deliveryFee, paymentMethod, orderType };
  };

  const getAppliedPromotionForProduct = (product: Product): AppliedPromotion | null => {
    if (!promotions || promotions.length === 0) return null;
    const applicable = promotions.filter(isPromotionActiveNow).find((p: any) => {
      if (p.type === 'product') {
        // Verificar se o produto está na lista de promotion_products
        if (p.promotion_products && Array.isArray(p.promotion_products)) {
          return p.promotion_products.some((pp: any) => pp.product_id === product.id);
        }
        // Fallback para compatibilidade com promoções antigas (target_id)
        return p.target_id === product.id;
      }
      if (p.type === 'category') return p.target_id && product.category_id === p.target_id;
      if (p.type === 'global') return true;
      return false;
    });
    if (!applicable) return null;

    // Se for promoção do tipo produto com promotion_products, usar o valor fixo
    if (applicable.type === 'product' && applicable.promotion_products && Array.isArray(applicable.promotion_products)) {
      const productPromotion = applicable.promotion_products.find((pp: any) => pp.product_id === product.id);
      if (productPromotion && productPromotion.fixed_price !== null && productPromotion.fixed_price !== undefined) {
        return {
          price: Number(productPromotion.fixed_price),
          originalPrice: product.price,
          promotionId: applicable.id,
          promotionName: applicable.name
        };
      }
    }

    // Para outros tipos de promoção, calcular desconto normalmente
    const discounted = computeDiscountedPrice(product.price, applicable);
    return { price: discounted, originalPrice: product.price, promotionId: applicable.id, promotionName: applicable.name };
  };

  const applyPromotionIfAny = (product: Product) => {
    const applied = getAppliedPromotionForProduct(product);
    if (!applied) return product;
    return { ...product, price: applied.price, originalPrice: applied.originalPrice, promotionId: applied.promotionId, promotionName: applied.promotionName } as Product & { originalPrice: number; promotionId: string; promotionName: string };
  };

  const getWhatsappFilteredCustomers = () => {
    if (!whatsappCustomerSearch.trim()) return [];
    return customers.filter(customer =>
      customer.name.toLowerCase().includes(whatsappCustomerSearch.toLowerCase()) ||
      (customer.phone && customer.phone.includes(whatsappCustomerSearch))
    ).slice(0, 5);
  };

  const selectWhatsappCustomer = (customer: CustomerWithGroups) => {
    setWhatsappSelectedCustomer(customer);
    setWhatsappCustomerSearch(customer.name);
    setShowWhatsappCustomerDropdown(false);
  };

  const handleWhatsAppOrderSubmit = async () => {
    if (!whatsappOrderText.trim()) {
      toast.error("Cole o pedido do WhatsApp");
      return;
    }

    try {
      const parsed = parseWhatsAppOrder(whatsappOrderText);

      if (parsed.items.length === 0) {
        toast.error("Não foi possível identificar os itens do pedido");
        return;
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Usuário não autenticado");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("establishment_id, establishments(*)")
        .eq("user_id", session.user.id)
        .single();

      if (!profile?.establishment_id) {
        toast.error("Estabelecimento não encontrado");
        return;
      }

      // Calculate discount if customer is selected
      let discountAmount = 0;
      let finalTotal = parsed.total;
      const subtotal = parsed.items.reduce((sum, item) => sum + item.price, 0);

      if (whatsappSelectedCustomer && whatsappSelectedCustomer.groups.length > 0) {
        const discount = getCustomerDiscount();
        if (discount.percentage > 0) {
          discountAmount = subtotal * (discount.percentage / 100);
        }
        if (discount.amount > 0) {
          discountAmount = Math.max(discountAmount, discount.amount);
        }
        finalTotal = subtotal - discountAmount;
      }

      const orderNumber = `PDV-${Date.now()}`;

      const { data: order, error: orderError } = await supabase
        .from("orders")
        .insert({
          establishment_id: profile.establishment_id,
          order_number: orderNumber,
          customer_name: whatsappSelectedCustomer?.name || whatsappCustomerSearch || "Cliente",
          customer_phone: whatsappSelectedCustomer?.phone,
          order_type: parsed.orderType,
          subtotal,
          discount_amount: discountAmount,
          total_amount: finalTotal || subtotal,
          payment_method: paymentMethodForInsert(parsed.paymentMethod),
          payment_status: "paid",
          status: "completed",
        })
        .select()
        .single();

      if (orderError) throw orderError;

      for (const item of parsed.items) {
        const { data: matchedProducts } = await supabase
          .from("products")
          .select("id")
          .eq("establishment_id", profile.establishment_id)
          .ilike("name", `%${item.name.split('-')[0].trim()}%`)
          .limit(1);

        const productId = matchedProducts?.[0]?.id || null;

        await supabase.from("order_items").insert({
          order_id: order.id,
          product_id: productId,
          quantity: item.quantity,
          unit_price: item.price / item.quantity,
          total_price: item.price,
          notes: item.notes,
        });
      }

      const receiptData: ReceiptData = {
        orderNumber,
        customerName: whatsappSelectedCustomer?.name || whatsappCustomerSearch || "Cliente",
        customerPhone: whatsappSelectedCustomer?.phone,
        customerAddress: whatsappSelectedCustomer?.address,
        items: parsed.items.map(item => ({
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.price / item.quantity,
          totalPrice: item.price,
          notes: item.notes,
        })),
        subtotal,
        discountAmount,
        deliveryFee: parsed.deliveryFee,
        totalAmount: finalTotal || subtotal,
        establishmentName: `${establishmentInfo.name || ''}${establishmentInfo.storeNumber ? ' - ' + establishmentInfo.storeNumber : ''}`,
        establishmentAddress: establishmentInfo.address,
        establishmentPhone: establishmentInfo.phone,
        paymentMethod: parsed.paymentMethod,
        orderType: parsed.orderType === "delivery" ? "ENTREGA" : "BALCÃO",
        createdAt: order?.created_at || new Date().toISOString(),
      };

      const printFn = isNaBrasaName(establishmentInfo.name)
        ? printReceiptNaBrasa
        : printReceipt;
      printFn(receiptData);

      toast.success(`Pedido ${orderNumber} processado e impresso com sucesso!`);
      setWhatsappDialogOpen(false);
      setWhatsappOrderText("");
      setWhatsappSelectedCustomer(null);
      setWhatsappCustomerSearch("");
    } catch (error) {
      toast.error("Erro ao processar pedido. Verifique o formato e tente novamente");
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]" aria-busy="true" aria-label="Carregando produtos">
          <div className="space-y-4">
            <Skeleton className="h-12 rounded-xl" />
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
            </div>
          </div>
          <Skeleton className="hidden h-96 rounded-2xl lg:block" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
          {editingOrderId && editingOrderNumber && (
            <p className="mb-4 rounded-xl bg-info/10 px-4 py-3 text-sm font-medium text-info">
              Editando o pedido #{editingOrderNumber}
            </p>
          )}
          <h1 className="sr-only">PDV</h1>

          <div className="grid gap-6 pb-20 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pb-0 xl:grid-cols-[minmax(0,1fr)_24rem]">
            {/* Products Section */}
            <ProductGrid
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              combos={combos}
              handleProductClick={handleProductClick}
              addComboToCart={addComboToCart}
              getProductsByCategory={getProductsByCategory}
              getAppliedPromotionForProduct={getAppliedPromotionForProduct}
            />

            {/* Carrinho: fica fixo ao lado, com o total sempre visível */}
            <section
              ref={cartSectionRef}
              aria-label="Carrinho"
              className="flex scroll-mt-16 flex-col rounded-2xl border bg-card shadow-card lg:sticky lg:top-8 lg:max-h-[calc(100vh-4rem)] lg:self-start"
            >
              <div className="flex items-center justify-between px-5 pt-5">
                <h2 className="text-lg font-semibold tracking-tight">Carrinho</h2>
                {cartCount > 0 && (
                  <span className="text-sm text-muted-foreground">{cartCount} {cartCount === 1 ? "item" : "itens"}</span>
                )}
              </div>
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 [scrollbar-width:thin]">
                  <CartItems
                    cart={cart}
                    updateQuantity={updateQuantity}
                    removeFromCart={removeFromCart}
                  />

                  <CustomerPicker
                    customerPhone={customerPhone}
                    setCustomerPhone={setCustomerPhone}
                    setCustomerName={setCustomerName}
                    customerSearch={customerSearch}
                    setCustomerSearch={setCustomerSearch}
                    selectedCustomer={selectedCustomer}
                    setSelectedCustomer={setSelectedCustomer}
                    showCustomerDropdown={showCustomerDropdown}
                    setShowCustomerDropdown={setShowCustomerDropdown}
                    getFilteredCustomers={getFilteredCustomers}
                    selectCustomer={selectCustomer}
                  />

                  <DeliveryOptions
                    includeDelivery={includeDelivery}
                    setIncludeDelivery={setIncludeDelivery}
                    deliveryFee={deliveryFee}
                    setDeliveryFee={setDeliveryFee}
                    establishmentSettings={establishmentSettings}
                    establishmentId={establishmentId}
                    setFreeDeliveryPromotionId={setFreeDeliveryPromotionId}
                    deliveryBoys={deliveryBoys}
                    selectedDeliveryBoy={selectedDeliveryBoy}
                    setSelectedDeliveryBoy={setSelectedDeliveryBoy}
                    loadDeliveryBoys={loadDeliveryBoys}
                  />

                  <div className="space-y-2">
                    <Label htmlFor="general-instructions">Observações do pedido</Label>
                    <Textarea
                      id="general-instructions"
                      placeholder="Ex.: enviar em sacos separados"
                      value={generalInstructions}
                      onChange={(e) => setGeneralInstructions(e.target.value)}
                      rows={2}
                      className="min-h-0 resize-none"
                    />
                  </div>
              </div>
              {cartCount > 0 && (
                <div className="space-y-4 border-t p-5">
                  <PaymentOptions
                    selectedCustomer={selectedCustomer}
                    paymentMethod={paymentMethod}
                    setPaymentMethod={setPaymentMethod}
                    useSplitPayment={useSplitPayment}
                    setUseSplitPayment={setUseSplitPayment}
                    paymentMethod2={paymentMethod2}
                    setPaymentMethod2={setPaymentMethod2}
                    paymentAmount1={paymentAmount1}
                    setPaymentAmount1={setPaymentAmount1}
                    paymentAmount2={paymentAmount2}
                    setPaymentAmount2={setPaymentAmount2}
                    calculateDiscountedTotal={calculateDiscountedTotal}
                    calculateTotal={calculateTotal}
                  />

                  <CartTotals
                    cart={cart}
                    deliveryFee={deliveryFee}
                    includeDelivery={includeDelivery}
                    freeDeliveryPromotionId={freeDeliveryPromotionId}
                    selectedCustomer={selectedCustomer}
                    paymentMethod={paymentMethod}
                    useSplitPayment={useSplitPayment}
                    setShowCashModal={setShowCashModal}
                    setCashGiven={setCashGiven}
                    setCashChange={setCashChange}
                    getCustomerDiscount={getCustomerDiscount}
                    calculateDiscountedTotal={calculateDiscountedTotal}
                    calculateSubtotal={calculateSubtotal}
                    calculateTotal={calculateTotal}
                    handleCheckout={handleCheckout}
                  />

                  {!editingOrderId && (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 w-full gap-2"
                      onClick={() => setShowCreditSaleModal(true)}
                      title="Atalho: F10"
                    >
                      <HandCoins className="h-4 w-4" />
                      Vender fiado
                      <kbd className="ml-1 rounded border bg-muted px-1.5 text-[11px] font-medium text-muted-foreground">F10</kbd>
                    </Button>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* No celular o carrinho fica abaixo dos produtos: este atalho leva até ele */}
          {cartCount > 0 && !cartOnScreen && (
            <button
              type="button"
              onClick={() => cartSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="fixed inset-x-4 bottom-4 z-20 flex h-14 items-center justify-between rounded-xl bg-highlight px-5 font-semibold text-highlight-foreground shadow-raised lg:hidden"
            >
              <span>Ver carrinho ({cartCount})</span>
              <span className="font-display text-lg">{formatCurrency(calculateTotal())}</span>
            </button>
          )}

      {/* Drink Selection Dialog */}
      <DrinkSelectionDialog
        showDrinkDialog={showDrinkDialog}
        setShowDrinkDialog={setShowDrinkDialog}
        pendingComboAsProduct={pendingComboAsProduct}
        products={products}
        isComboDrink={isComboDrink}
        selectedDrink={selectedDrink}
        setSelectedDrink={setSelectedDrink}
        setPendingComboAsProduct={setPendingComboAsProduct}
        handleDrinkConfirm={handleDrinkConfirm}
      />

      {/* Sauce Selection Dialog */}
      <SauceSelectionDialog
        showSauceDialog={showSauceDialog}
        setShowSauceDialog={setShowSauceDialog}
        selectedProduct={selectedProduct}
        freeSauceCountFor={freeSauceCountFor}
        sauceOptions={sauceOptions}
        selectedSauces={selectedSauces}
        handleSauceToggle={handleSauceToggle}
        calculateSaucePrice={calculateSaucePrice}
        sauceNote={sauceNote}
        setSauceNote={setSauceNote}
        handleSauceConfirm={handleSauceConfirm}
      />

      {/* WhatsApp Order Dialog */}
      <WhatsAppOrderDialog
        whatsappDialogOpen={whatsappDialogOpen}
        setWhatsappDialogOpen={setWhatsappDialogOpen}
        whatsappOrderText={whatsappOrderText}
        setWhatsappOrderText={setWhatsappOrderText}
        whatsappSelectedCustomer={whatsappSelectedCustomer}
        setWhatsappSelectedCustomer={setWhatsappSelectedCustomer}
        whatsappCustomerSearch={whatsappCustomerSearch}
        setWhatsappCustomerSearch={setWhatsappCustomerSearch}
        showWhatsappCustomerDropdown={showWhatsappCustomerDropdown}
        setShowWhatsappCustomerDropdown={setShowWhatsappCustomerDropdown}
        getWhatsappFilteredCustomers={getWhatsappFilteredCustomers}
        selectWhatsappCustomer={selectWhatsappCustomer}
        handleWhatsAppOrderSubmit={handleWhatsAppOrderSubmit}
      />

      {/* Cash Payment Dialog */}
      <CashPaymentDialog
        showCashModal={showCashModal}
        setShowCashModal={setShowCashModal}
        selectedCustomer={selectedCustomer}
        calculateDiscountedTotal={calculateDiscountedTotal}
        calculateTotal={calculateTotal}
        cashGiven={cashGiven}
        setCashGiven={setCashGiven}
        cashChange={cashChange}
        setCashChange={setCashChange}
        handleCheckout={handleCheckout}
      />

      <AddonsModal
        open={showAddonsModal}
        onClose={() => {
          setShowAddonsModal(false);
          setPendingProduct(null);
          setPendingNotes(undefined);
          setPendingSaucePrice(undefined);
        }}
        onConfirm={handleAddonsConfirm}
        productId={pendingProduct?.id || ""}
        categoryId={pendingProduct?.category_id || null}
        establishmentId={establishmentId || ""}
        productName={pendingProduct?.name || ""}
        variant="normal"
      />

      <PixPaymentModal
        open={showPixModal}
        onClose={() => setShowPixModal(false)}
        orderId={pendingOrderId}
        amount={pendingOrderAmount}
        onPaymentConfirmed={handlePixPaymentConfirmed}
      />

      <CashRequiredModal
        open={showCashRequiredModal}
        onClose={() => setShowCashRequiredModal(false)}
        onOpenCash={() => navigate("/finance/cash")}
      />

      {/* Credit Sale Modal */}
      <CreditSaleModal
        open={showCreditSaleModal}
        onClose={() => setShowCreditSaleModal(false)}
        cart={cart}
        totalAmount={selectedCustomer && selectedCustomer.groups.length > 0 ?
          calculateDiscountedTotal() : calculateTotal()}
        subtotal={calculateSubtotal()}
        discountAmount={selectedCustomer && selectedCustomer.groups.length > 0 ?
          (calculateSubtotal() + ((includeDelivery && !freeDeliveryPromotionId) ? deliveryFee : 0) - (selectedCustomer && selectedCustomer.groups.length > 0 ?
            calculateDiscountedTotal() : calculateTotal())) : 0}
        deliveryFee={(includeDelivery && !freeDeliveryPromotionId) ? deliveryFee : 0}
        onConfirm={handleCreditSaleConfirm}
      />

      {/* Credit Due Date Alert Modal */}
      <CreditDueDateAlertModal
        open={showDueDateAlert}
        onClose={() => {
          setShowDueDateAlert(false);
          dismissAlert();
        }}
        orders={dueTodayOrders}
      />
    </AppShell>
  );
};

export default PDV;
