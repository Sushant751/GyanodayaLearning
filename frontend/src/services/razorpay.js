import api from './api';

function loadScript(src) {
  return new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

/**
 * Initiates a Razorpay Checkout flow using the Admin-configured Razorpay URL & Keys.
 * @param {{ itemType: 'Course' | 'MockTest', itemId: number, user: object, onSuccess: (data: any) => void, onError: (msg: string) => void }} params
 */
export async function startRazorpayCheckout({ itemType, itemId, user, onSuccess, onError }) {
  try {
    const { data: order } = await api.post('/payments/razorpay/create-order', {
      itemType,
      itemId,
    });

    const loaded = await loadScript(
      order.checkoutScriptUrl || 'https://checkout.razorpay.com/v1/checkout.js'
    );
    if (!loaded || !window.Razorpay) {
      onError('Could not load Razorpay Checkout script. Please check the Checkout URL in Admin → Razorpay Settings.');
      return;
    }

    const options = {
      key: order.keyId,
      amount: order.amount,
      currency: order.currency || 'INR',
      name: 'Gyanodaya Learning',
      description: order.itemName,
      order_id: order.orderId,
      prefill: {
        name: user?.fullName || '',
        email: user?.email || '',
      },
      theme: {
        color: '#0ea5e9',
      },
      handler: async function (response) {
        try {
          const { data: verifyData } = await api.post('/payments/razorpay/verify', {
            itemType,
            itemId,
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          });
          onSuccess(verifyData);
        } catch (err) {
          onError(err.response?.data?.message || 'Razorpay signature verification failed.');
        }
      },
      modal: {
        ondismiss: function () {
          onError('Payment cancelled.');
        },
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', function (resp) {
      onError(resp.error?.description || 'Razorpay payment failed.');
    });
    rzp.open();
  } catch (err) {
    onError(err.response?.data?.message || 'Unable to initiate Razorpay payment.');
  }
}
