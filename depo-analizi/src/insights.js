const mb = bytes => (bytes / 1048576).toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function insights(items, totals) {
    const list = [];
    const add = (item, kind, title, text) => {
        if (!list.some(i => i.name === item.name)) list.push({ name: item.name, kind, title, text });
    };
    for (const item of items.filter(i => i.verdict === "removable")) {
        add(item, "removable", `${item.name}: Node'da karşılığı var`, `Yerine ${item.replacement.text} yazılabilir.`);
    }
    for (const item of items) {
        const share = item.weight && totals.bytes ? item.weight.bytes / totals.bytes : 0;
        if (share >= 0.25 && item.uses <= 2 && item.files > 0) {
            add(item, "heavy", `${item.name}: ${mb(item.weight.bytes)} MB, ${item.uses} yerde`,
                `Ölçülen boyutun %${Math.round(share * 100)}'i buradan geliyor. Canlı ortamda gerekli mi, daha hafif bir seçenek var mı bakın.`);
        }
    }
    for (const item of items) {
        if (item.weight && item.weight.packages >= 10 && item.weight.packages >= totals.packages * 0.4) {
            add(item, "wide", `${item.name}: ${item.weight.packages} paket getiriyor`,
                item.uses > 2 ? `${item.files} dosyada kullanılıyor; çıkarmak pahalı olur.` : "Kullanımı az; bu ağaca değip değmediğine bakın.");
        }
    }
    for (const item of items.filter(i => i.verdict === "review" && i.files === 0)) {
        add(item, "unused", `${item.name}: kodda bulunamadı`, "Ayar dosyaları da kullanmıyorsa silinebilir.");
    }
    const dotenv = items.find(i => i.name === "dotenv" && i.files > 0);
    if (dotenv) add(dotenv, "native", "dotenv: Node'da benzeri var", "Node 20.6 ve üstünde --env-file aynı işi görür; davranış farkını kontrol edin.");
    return list.slice(0, 4);
}
