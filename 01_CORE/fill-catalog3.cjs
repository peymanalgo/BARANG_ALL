const fs = require('fs');
const p = 'src/BARANG.Core.Domain/Lookups/DomainReferenceCatalog.cs';
let s = fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const TY = JSON.parse(fs.readFileSync('type-translations.json', 'utf8'));

// Types: الگو new("code", ["domains"], "EN", "FA", "AR", "ES", Scope)
let filled = 0, missed = [];
for (const [code, tr] of Object.entries(TY)) {
  const esc = code.replace(/\./g, '\\.');
  const re = new RegExp('(new\\("' + esc + '", \\["[^\\]]*"\\], "[^"]*", "[^"]*", "[^"]*", "[^"]*"), (LookupScope\\.[A-Za-z]+)\\)');
  const m = s.match(re);
  if (m) {
    s = s.replace(m[0], m[1] + ', "' + de(tr[0]) + '", "' + de(tr[1]) + '", "' + de(tr[2]) + '", "' + de(tr[3]) + '", "' + de(tr[4]) + '", ' + m[2] + ')');
    filled++;
  } else missed.push(code);
}
function de(x) { return x.replace(/"/g, '\\"'); }
console.log('filled:', filled, 'missed:', missed.join(','));

// Domains هم ۵ زبان بگیرند
const DOM = {
  'shared': ['Gemeinsame Stammdaten','Stamgegevens','Dati principali condivisi','Données de base partagées','Dados básicos compartilhados'],
  'customers': ['Kundenstammdaten','Klantstamgegevens','Dati principali clienti','Données de référence clients','Dados de referência de clientes'],
  'suppliers': ['Lieferantenstammdaten','Leveranciersstamgegevens','Dati principali fornitori','Données de référence fournisseurs','Dados de referência de fornecedores'],
  'products': ['Produktstammdaten','Productstamgegevens','Dati principali prodotti','Données de référence produits','Dados de referência de produtos'],
  'artwork': ['Design-Stammdaten','Ontwerpstamgegevens','Dati principali design','Données de référence des designs','Dados de referência de designs'],
  'orders': ['Bestellstammdaten','Orderstamgegevens','Dati principali ordini','Données de référence des commandes','Dados de referência de pedidos'],
  'pricing': ['Preisstammdaten','Prijsstamgegevens','Dati principali prezzi','Données de référence tarifaires','Dados de referência de preços'],
  'finance': ['Finanzstammdaten','Finanziële stamgegevens','Dati principali finanziari','Données de référence financières','Dados de referência financeiros'],
  'inventory': ['Lager- und Einkaufsstammdaten','Voorraad- en inkoopstamgegevens','Dati principali magazzino e acquisti','Données stocks et achats','Dados de estoque e compras'],
  'equipment': ['Anlagenstammdaten','Apparatuurstamgegevens','Dati principali attrezzature','Données de référence des équipements','Dados de referência de equipamentos'],
  'production': ['Design-, Druck- und Pressestammdaten','Ontwerp-, druk- en persstamgegevens','Dati principali design, stampa e presse','Données conception, impression et presse','Dados de design, impressão e prensa'],
  'quality': ['Qualitäts- und Reproduktionsstammdaten','Kwaliteits- en reproductiestamgegevens','Dati principali controllo qualità e riproduzione','Données contrôle qualité et reproduction','Dados de controle de qualidade e reprodução'],
  'logistics': ['Verpackungs- und Versandstammdaten','Verpakkings- en verzendstamgegevens','Dati principali imballaggio e consegna','Données emballage, expédition et livraison','Dados de embalagem, envio e entrega'],
  'workflow': ['Workflow-Stammdaten','Workflowstamgegevens','Dati principali workflow','Données boîte de réception et workflow','Dados de caixa de entrada e fluxo de trabalho'],
};
for (const [code, tr] of Object.entries(DOM)) {
  const re = new RegExp('(new\\("' + code + '", "[^"]*", "[^"]*", "[^"]*", "[^"]*", "[^"]*")\\)');
  const m = s.match(re);
  if (m) s = s.replace(m[0], m[1] + ', "' + tr.join('", "') + '")');
}
fs.writeFileSync(p, s, 'utf8');
console.log('done');
