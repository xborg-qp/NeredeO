// Sade: Dağınık action dosyalarını tek kapıda toplar; eski import yolları bozulmaz.
// Teknik: barrel dosyası, export * ile auth/item/device/consumable/admin/user/request/approval action'larını yeniden dışa aktarır; \"use server\" yönergesi yok, gerçek yönerge her alt dosyada.
/** Geriye uyumlu barrel: tüm action'lar ince adaptörlere bölündü. */
export * from "./actions/auth.actions";
export * from "./actions/item.actions";
export * from "./actions/device.actions";
export * from "./actions/consumable.actions";
export * from "./actions/admin.actions";
export * from "./actions/user.actions";
export * from "./actions/request.actions";
export * from "./actions/approval.actions";
