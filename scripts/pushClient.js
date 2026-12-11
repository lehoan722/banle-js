export async function registerPushNotifications({
    manv,
    diadiem,
    role = 'staff'
}) {
    try {
        console.log("Bắt đầu đăng ký push:", { manv, diadiem, role });

        if (!('serviceWorker' in navigator)) {
            console.warn("Trình duyệt không hỗ trợ serviceWorker");
            return;
        }

        if (!('PushManager' in window)) {
            console.warn("Trình duyệt không hỗ trợ PushManager");
            return;
        }

        if (!('Notification' in window)) {
            console.warn("Trình duyệt không hỗ trợ Notification");
            return;
        }

        const permission = await Notification.requestPermission();

        console.log("Notification permission:", permission);

        if (permission !== 'granted') {
            console.warn('Không được cấp quyền notification');
            return;
        }

        const reg = await navigator.serviceWorker.ready;

        const publicKey = 'BN8W0LhqELqb_J3zCwSlOfJhwo5fCjxEJjp-IlT5ddpLSAONRZBUb0R75S_88yfvmVxTws_obGt35EsczHbGXKM';

        let sub = await reg.pushManager.getSubscription();

        if (!sub) {
            sub = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(publicKey)
            });
        }

        // Use existing verified notification device token when available.
        const { data: sessionData } = await window.supabase.auth.getSession();
        const jwt = sessionData?.session?.access_token;
        if (!jwt) return;
        const deviceKey = `ht_notify_v1_device_${String(diadiem).toLowerCase()}_${String(manv).trim().toUpperCase()}`;
        const deviceToken = role === 'staff' ? localStorage.getItem(deviceKey) : null;

        const resp = await fetch('/api/qlnv-save-push-subscription', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${jwt}`
            },
            body: JSON.stringify({
                action: 'save',
                manv,
                diadiem,
                role,
                subscription: sub.toJSON(),
                ...(deviceToken ? {device_token: deviceToken} : {})
            })
        });

        const result = await resp.json().catch(() => null);

        console.log("Kết quả lưu push subscription:", resp.status);

        if (!resp.ok) {
            if (result?.code === 'PUSH_CAN_XAC_NHAN') {
                console.info('Dùng nút Đăng ký thiết bị trong Trung tâm thông báo V1, sau đó mở lại trang.');
            } else console.warn('Không lưu được push subscription:', resp.status);
        }

    } catch (err) {
        console.error("Lỗi registerPushNotifications:", err);
    }
}

function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 =
        (base64String + padding)
            .replace(/\-/g, '+')
            .replace(/_/g, '/');

    const rawData = window.atob(base64);

    return Uint8Array.from([...rawData]
        .map(char => char.charCodeAt(0)));
}
