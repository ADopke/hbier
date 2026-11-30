import { ler, gravar, lerVarios, exigirLogin, corpo, erro, protegido, novoId } from "./_lib.js";

// Setores e itens conforme Checklist_Limpeza_Setores_HBier.xlsx
// 11 setores, 77 itens no total
export const SETORES = {
  sala_malte:         { nome: "Sala de Malte",                 responsavel: "Matheus"   },
  deposito_chopeiras: { nome: "Depósito Chopeiras/Cilindros",  responsavel: "Jefferson" },
  deposito:           { nome: "Depósito",                      responsavel: "Jefferson" },
  sala_barris:        { nome: "Sala de Limpeza de Barris",     responsavel: "Alex"      },
  brassagem:          { nome: "Brassagem",                     responsavel: "Rhafael"   },
  adega:              { nome: "Adega",                         responsavel: "Pablo"     },
  envase:             { nome: "Envase",                        responsavel: "Leonardo"  },
  enfardamento:       { nome: "Enfardamento",                  responsavel: "Alex"      },
  sleeve:             { nome: "Sleeve",                        responsavel: "Bruno"     },
  camara_fria:        { nome: "Câmara Fria",                   responsavel: "Alex"      },
  container:          { nome: "Container",                     responsavel: "Alex"      },
  veiculos:           { nome: "Veículos",                      responsavel: "Lampiao"   },
};

// Itens por setor com frequência conforme planilha
export const ITENS_POR_SETOR = {
  sala_malte: [
    { id:"piso",        nome:"Piso",              freq:"semanal"    },
    { id:"paredes",     nome:"Paredes",            freq:"mensal"     },
    { id:"pia",         nome:"Pia",                freq:"semanal"    },
    { id:"grades_piso", nome:"Grades do piso",     freq:"quinzenal"  },
    { id:"ralo",        nome:"Ralo",               freq:"quinzenal"  },
    { id:"maq_funil",   nome:"Máquina (Funil)",    freq:"a_cada_uso" },
    { id:"maq_carcaca", nome:"Máquina (Carcaça)",  freq:"a_cada_uso" },
  ],
  deposito_chopeiras: [
    { id:"piso",     nome:"Piso",      freq:"quinzenal" },
    { id:"paredes",  nome:"Paredes",   freq:"mensal"    },
    { id:"bancadas", nome:"Bancadas",  freq:"quinzenal" },
  ],
  deposito: [
    { id:"piso",     nome:"Piso",      freq:"quinzenal" },
    { id:"paredes",  nome:"Paredes",   freq:"mensal"    },
    { id:"mesas",    nome:"Mesas",     freq:"quinzenal" },
    { id:"armarios", nome:"Armários",  freq:"quinzenal" },
  ],
  sala_barris: [
    { id:"piso",          nome:"Piso",                          freq:"semanal"    },
    { id:"paredes",       nome:"Paredes",                       freq:"quinzenal"  },
    { id:"teto",          nome:"Teto",                          freq:"anual"      },
    { id:"grades_piso",   nome:"Grades do piso",                freq:"quinzenal"  },
    { id:"ralo",          nome:"Ralo",                          freq:"quinzenal"  },
    { id:"maq_soda",      nome:"Máquina (Tanque Soda)",         freq:"a_cada_uso" },
    { id:"maq_perac",     nome:"Máquina (Tanque Peracético)",   freq:"a_cada_uso" },
    { id:"maq_bocal",     nome:"Máquina (Bocal de acoplamento)",freq:"a_cada_uso" },
    { id:"maq_carcaca",   nome:"Máquina (Carcaça)",             freq:"semanal"    },
  ],
  brassagem: [
    { id:"piso",          nome:"Piso",                      freq:"semanal"    },
    { id:"paredes",       nome:"Paredes",                    freq:"mensal"     },
    { id:"pia",           nome:"Pia",                        freq:"quinzenal"  },
    { id:"geladeira",     nome:"Geladeira (Interno/Externo)",freq:"quinzenal"  },
    { id:"grades_piso",   nome:"Grades do piso",             freq:"quinzenal"  },
    { id:"ralo",          nome:"Ralo",                       freq:"semanal"    },
    { id:"maquinas",      nome:"Máquinas",                   freq:"a_cada_uso" },
    { id:"tubulacoes",    nome:"Tubulações externas",        freq:"quinzenal"  },
    { id:"bancada",       nome:"Bancada",                    freq:"quinzenal"  },
    { id:"tq_agua_quente",nome:"Tanque de Água Quente",      freq:"quinzenal"  },
  ],
  adega: [
    { id:"piso",        nome:"Piso",                   freq:"semanal"    },
    { id:"paredes",     nome:"Paredes",                 freq:"mensal"     },
    { id:"grades_piso", nome:"Grades do piso",          freq:"quinzenal"  },
    { id:"ralo",        nome:"Ralo",                    freq:"quinzenal"  },
    { id:"tanques",     nome:"Tanques",                 freq:"a_cada_uso" },
    { id:"saca_amostra",nome:"Saca amostra / Escotilha",freq:"a_cada_uso" },
    { id:"calota",      nome:"Calota dos tanques",      freq:"anual"      },
    { id:"tubulacoes",  nome:"Tubulações externas",     freq:"quinzenal"  },
  ],
  envase: [
    { id:"piso",          nome:"Piso",                  freq:"semanal"    },
    { id:"paredes",       nome:"Paredes",                freq:"mensal"     },
    { id:"grades_piso",   nome:"Grades do piso",         freq:"quinzenal"  },
    { id:"ralo",          nome:"Ralo",                   freq:"quinzenal"  },
    { id:"maq_bicos",     nome:"Máquina (Bicos)",        freq:"a_cada_uso" },
    { id:"maq_assoalho",  nome:"Máquina (Assoalho)",    freq:"a_cada_uso" },
    { id:"maq_cip",       nome:"Máquina (CIP)",          freq:"a_cada_uso" },
    { id:"tubulacoes",    nome:"Tubulações externas",    freq:"quinzenal"  },
    { id:"bancada",       nome:"Bancada de Apoio",       freq:"semanal"    },
    { id:"forno_vapor",   nome:"Forno Vapor",            freq:"quinzenal"  },
    { id:"mesa_acum",     nome:"Mesa Acumuladora",       freq:"a_cada_uso" },
  ],
  enfardamento: [
    { id:"piso",       nome:"Piso",                     freq:"semanal"    },
    { id:"paredes",    nome:"Paredes",                   freq:"mensal"     },
    { id:"grades_piso",nome:"Grades do piso",            freq:"quinzenal"  },
    { id:"ralo",       nome:"Ralo",                      freq:"quinzenal"  },
    { id:"maq_esteira",nome:"Máquinas (Esteira)",        freq:"a_cada_uso" },
    { id:"maq_cabine", nome:"Máquinas (Cabine do Forno)",freq:"a_cada_uso" },
    { id:"maq_mesa",   nome:"Máquina (Mesa Acumuladora)",freq:"a_cada_uso" },
  ],
  sleeve: [
    { id:"piso",         nome:"Piso",              freq:"semanal"    },
    { id:"paredes",      nome:"Paredes",            freq:"mensal"     },
    { id:"grades_piso",  nome:"Grades do piso",     freq:"quinzenal"  },
    { id:"ralo",         nome:"Ralo",               freq:"quinzenal"  },
    { id:"maq_esteira",  nome:"Máquina (Esteira)",  freq:"a_cada_uso" },
    { id:"maq_cabine",   nome:"Máquina (Cabine)",   freq:"a_cada_uso" },
    { id:"maq_sensores", nome:"Máquina (Sensores)", freq:"a_cada_uso" },
    { id:"maq_torpedo",  nome:"Máquina (Torpedo)",  freq:"a_cada_uso" },
    { id:"maq_facas",    nome:"Máquina (Facas)",    freq:"a_cada_uso" },
    { id:"bancada",      nome:"Bancada",            freq:"semanal"    },
  ],
  camara_fria: [
    { id:"piso",   nome:"Piso",    freq:"mensal" },
    { id:"paredes",nome:"Paredes", freq:"mensal" },
    { id:"teto",   nome:"Teto",    freq:"mensal" },
    { id:"porta",  nome:"Porta",   freq:"mensal" },
    { id:"rampa",  nome:"Rampa",   freq:"mensal" },
  ],
  container: [
    { id:"piso",   nome:"Piso",    freq:"mensal" },
    { id:"paredes",nome:"Paredes", freq:"mensal" },
    { id:"teto",   nome:"Teto",    freq:"mensal" },
    { id:"porta",  nome:"Porta",   freq:"mensal" },
  ],
  veiculos: [
    { id:"expert",  nome:"Expert",  freq:"semanal" },
    { id:"courier", nome:"Courier", freq:"semanal" },
  ],
};

// Limite em dias por frequência para calcular status
export const LIMITE_DIAS = {
  semanal:    7,
  quinzenal:  15,
  mensal:     30,
  anual:      365,
  a_cada_uso: 3,   // alerta se passou 3 dias sem registrar
  eventual:   30,
};

function chaveSetor(setor)        { return `limpeza:${setor}`; }
/* ══════════════════════════════════════════════════════════════════════
   v3.21.0 — AGENDA DE LIMPEZA: dia fixo por item, "a cada uso" ligado à
   Programação, instruções de "como limpar" e lista do dia por pessoa
   ══════════════════════════════════════════════════════════════════════ */
const CHAVE_AGENDA     = "limpeza:_agenda";      // { setor: { item: { dia: 1..6, mes: 1..12 } } }
const CHAVE_INSTRUCOES = "limpeza:_instrucoes";  // { setor: { item: "texto" } }
const AGENDA_INICIO    = "2026-11-30";           // ocorrências antes disso não contam como atraso

// "a cada uso": o que dispara cada item
const GATILHOS = {
  sala_malte:   { maq_funil: "brassagem", maq_carcaca: "brassagem" },
  brassagem:    { maquinas: "brassagem" },
  envase:       { maq_bicos: "envase", maq_assoalho: "envase", maq_cip: "envase", mesa_acum: "envase" },
  enfardamento: { maq_esteira: "envase", maq_cabine: "envase", maq_mesa: "envase" },
  sleeve:       { maq_esteira: "envase", maq_cabine: "envase", maq_sensores: "envase", maq_torpedo: "envase", maq_facas: "envase" },
  sala_barris:  { maq_soda: "barril", maq_perac: "barril", maq_bocal: "barril" },
  adega:        { tanques: "zerado", saca_amostra: "zerado" },
};
const GATILHO_TXT = { brassagem: "dia de brassagem", envase: "dia de envase", barril: "dia de barril", zerado: "tanque zerado" };

// rascunho de "como limpar" pelo nome do item (o gestor corrige no app)
function instrucaoPadrao(nome) {
  const n = String(nome || "").toLowerCase();
  if (/piso/.test(n))      return "Recolher sujeira solta → lavar com detergente alcalino diluído e escova/vassoura → enxaguar com água → puxar com rodo até o ralo. Não deixar poças. EPI: bota e luva.";
  if (/parede|teto/.test(n)) return "Aplicar detergente com pulverizador de cima para baixo → esfregar com escova de cabo longo (sem raspar a pintura) → enxaguar → secar respingos. EPI: luva e óculos.";
  if (/grade/.test(n))     return "Retirar as grades → escovar com detergente alcalino → enxaguar → recolocar bem encaixadas.";
  if (/ralo/.test(n))      return "Abrir, retirar resíduos do sifão/cesto → escovar com detergente → enxaguar → aplicar sanitizante (peracético) → fechar.";
  if (/pia|bancada|mesa|arm[aá]rio/.test(n)) return "Retirar objetos → limpar com detergente neutro e pano/esponja → enxaguar ou passar pano úmido → sanitizar com álcool 70% → deixar secar.";
  if (/geladeira/.test(n)) return "Retirar o conteúdo e descartar vencidos → limpar prateleiras e borrachas com detergente neutro → secar → álcool 70% → recolocar.";
  if (/tubula/.test(n))    return "Pano úmido com detergente neutro por fora das linhas, suportes e conexões → enxaguar com pano limpo → conferir vazamentos e avisar se houver.";
  if (/tanque de [aá]gua/.test(n)) return "Esvaziar → enxaguar → limpar com detergente alcalino → enxaguar até sair limpo → inspecionar visor e válvulas.";
  if (/tanques?$|calota/.test(n)) return "CIP completo: enxágue → soda cáustica quente → enxágue → ácido → enxágue → sanitizante (peracético). Registrar concentrações e temperatura.";
  if (/saca amostra|escotilha/.test(n)) return "Desmontar o saca-amostra/abrir escotilha → escovar com detergente → enxaguar → borrifar peracético → montar.";
  if (/soda|perac/.test(n)) return "Conferir nível e concentração da solução → completar ou trocar se saturada → limpar a parte externa do tanque.";
  if (/bico|bocal|torpedo|facas|sensores/.test(n)) return "Desligar e travar a máquina → desmontar a peça → limpar com detergente e escova macia → enxaguar → sanitizar (álcool 70% / peracético) → montar e testar.";
  if (/m[aá]quina|esteira|cabine|carca|funil|assoalho|cip|forno/.test(n)) return "Desligar e travar a máquina → retirar resíduos (malte, cola, vidro, cerveja) → limpar com detergente e pano/escova → enxaguar sem molhar painel e motores → secar → sanitizar contatos com produto → religar e testar.";
  if (/porta|rampa/.test(n)) return "Limpar com detergente neutro e pano → atenção às borrachas de vedação e trilhos → secar.";
  if (/expert|courier|ve[ií]culo/.test(n)) return "Retirar lixo e objetos da cabine e baú → aspirar/varrer → pano úmido no painel → lavar o baú por dentro → conferir cheiro e umidade.";
  return "Retirar sujeira solta → limpar com o produto indicado → enxaguar → secar → conferir se ficou como deve.";
}

function spISO(d) { return new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10); }
function dataDe(iso) { return new Date(iso + "T12:00:00Z"); }
function somaDias(iso, n) { const d = dataDe(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function dow(iso) { return dataDe(iso).getUTCDay(); }
function semanaDoMes(iso) { return Math.floor((dataDe(iso).getUTCDate() - 1) / 7) + 1; }
function segundaDe(iso) { const w = dow(iso); return somaDias(iso, -((w + 6) % 7)); }

function ehOcorrencia(iso, freq, ag) {
  const w = dow(iso), dia = ag.dia || 1;
  if (freq === "diaria") return w >= 1 && w <= 6;
  if (w !== dia) return false;
  if (freq === "semanal") return true;
  const sm = semanaDoMes(iso), alvo = ag.semana || 1;
  if (freq === "quinzenal") return sm <= 4 && (sm % 2) === (alvo % 2);          // semanas 1 e 3, ou 2 e 4
  if (freq === "mensal") return sm === Math.min(4, alvo);
  if (freq === "anual") return sm === Math.min(4, alvo) && (dataDe(iso).getUTCMonth() + 1) === (ag.mes || 1);
  return false;
}
function ultimaOcorrencia(hoje, freq, ag) {
  for (let i = 0; i < 400; i++) { const d = somaDias(hoje, -i); if (d < AGENDA_INICIO) return null; if (ehOcorrencia(d, freq, ag)) return d; }
  return null;
}
function proximaOcorrencia(hoje, freq, ag, ate) {
  for (let i = 1; i <= ate; i++) { const d = somaDias(hoje, i); if (ehOcorrencia(d, freq, ag)) return d; }
  return null;
}
function agendaPadrao() {
  const ag = {};
  Object.keys(ITENS_POR_SETOR).forEach((setor, si) => {
    ag[setor] = {};
    ITENS_POR_SETOR[setor].forEach((it, ii) => { ag[setor][it.id] = { dia: ((si + ii) % 5) + 1, semana: ((si * 2 + ii) % 4) + 1, mes: ((si * 3 + ii) % 12) + 1 }; });
  });
  return ag;
}

async function montarAgenda(hoje) {
  const setores = Object.keys(SETORES);
  const [regs, respSalvos, freqSalvas, agSalva, instSalvas] = await Promise.all([
    lerVarios(setores.map(chaveSetor)), ler(CHAVE_RESPONSAVEIS), ler(CHAVE_FREQUENCIAS), ler(CHAVE_AGENDA), ler(CHAVE_INSTRUCOES),
  ]);
  const agPadrao = agendaPadrao();
  // gatilhos da Programação (últimas 2 semanas + esta) e zerados de tanque
  const seg = segundaDe(hoje), semanas = [somaDias(seg, -14), somaDias(seg, -7), seg];
  const progs = await lerVarios(semanas.flatMap((sm) => [`prog:${sm}`, `prog:barril:${sm}`]));
  const OFF = { Segunda: 0, "Terça": 1, Quarta: 2, Quinta: 3, Sexta: 4, "Sábado": 5, Domingo: 6 };
  const disparos = { brassagem: new Set(), envase: new Set(), barril: new Set(), zerado: new Set() };
  semanas.forEach((sm, i) => {
    const itens = progs[i * 2]; const lista = Array.isArray(itens) ? itens : (itens && itens.itens) || [];
    lista.forEach((it) => {
      const d = it.dataISO || (it.dia && OFF[it.dia] != null ? somaDias(sm, OFF[it.dia]) : "");
      if (!d || d > hoje) return;
      if (it.tipo === "brassagem" && (it.resultado || (it.checks && it.checks.moagemMalte) || d < hoje)) disparos.brassagem.add(d);
      if (it.tipo === "envase") disparos.envase.add(d);
      if (it.tipo === "barril") disparos.barril.add(d);
    });
    const bar = progs[i * 2 + 1]; const bl = Array.isArray(bar) ? bar : bar ? Object.values(bar).flat() : [];
    bl.forEach((r) => { const d = r && (r.dataISO || ""); if (d && d <= hoje) disparos.barril.add(String(d).slice(0, 10)); });
  });
  const hists = await lerVarios(["tq01", "tq02", "tq03", "tq04", "tq05", "tq06", "tq07", "tq08"].map((id) => `tanques:historico:${id}`));
  (hists || []).forEach((h) => (h || []).forEach((x) => { const d = x && x.encerradoEm ? spISO(new Date(x.encerradoEm)) : ""; if (d && d >= somaDias(hoje, -21) && d <= hoje) disparos.zerado.add(d); }));

  const tarefas = [];
  setores.forEach((setor, si) => {
    const registros = regs[si] || [];
    const ultimo = {};
    registros.forEach((r) => { if (!ultimo[r.item] || r.em > ultimo[r.item].em) ultimo[r.item] = r; });
    const resp = (respSalvos && respSalvos[setor]) || SETORES[setor].responsavel;
    (ITENS_POR_SETOR[setor] || []).forEach((it) => {
      const freq = (freqSalvas && freqSalvas[setor] && freqSalvas[setor][it.id]) || it.freq;
      const ag = { ...agPadrao[setor][it.id], ...((agSalva && agSalva[setor] && agSalva[setor][it.id]) || {}) };
      const u = ultimo[it.id]; const feitoDia = u ? spISO(new Date(u.em)) : "";
      let devido = null, proxima = null, quando = "";
      if (freq === "a_cada_uso") {
        const g = GATILHOS[setor] && GATILHOS[setor][it.id];
        if (g) {
          const ds = [...disparos[g]].filter((d) => d >= AGENDA_INICIO).sort();
          devido = ds.length ? ds[ds.length - 1] : null; quando = GATILHO_TXT[g];
        }
      } else if (freq !== "eventual") {
        devido = ultimaOcorrencia(hoje, freq, ag);
        proxima = proximaOcorrencia(hoje, freq, ag, 6);
      }
      let status = "sem";
      if (devido) status = feitoDia && feitoDia >= devido ? (feitoDia === hoje ? "feita" : "ok") : (devido === hoje ? "hoje" : "atrasada");
      if ((status === "ok" || status === "sem") && proxima) status = "proxima";
      if (status === "sem" || status === "ok") return;
      tarefas.push({
        setor, setorNome: SETORES[setor].nome, item: it.id, nome: it.nome, freq, dia: ag.dia, semana: ag.semana, mes: ag.mes, quando, responsavel: resp,
        status, devido, proxima: status === "proxima" ? proxima : null,
        diasAtraso: status === "atrasada" ? Math.round((dataDe(hoje) - dataDe(devido)) / 86400000) : 0,
        ultimo: u ? { em: u.em, por: u.nomeFeitoPor || u.feitoPor } : null,
        instrucao: (instSalvas && instSalvas[setor] && instSalvas[setor][it.id]) || instrucaoPadrao(it.nome),
      });
    });
  });
  return tarefas;
}

const CHAVE_RESPONSAVEIS = "limpeza:_responsaveis";
const CHAVE_FREQUENCIAS  = "limpeza:_frequencias";

export default protegido(async function handler(req, res) {
  const sessao = await exigirLogin(req, res);
  if (!sessao) return;

  /* ---------- GET: resumo geral ---------- */
  if (req.method === "GET" && req.query.resumo === "1") {
    const resultado = {};
    for (const setor of Object.keys(SETORES)) {
      const registros = (await ler(chaveSetor(setor))) || [];
      const ultimoPorItem = {};
      registros.forEach((r) => {
        if (!ultimoPorItem[r.item] || r.em > ultimoPorItem[r.item].em)
          ultimoPorItem[r.item] = r;
      });
      resultado[setor] = ultimoPorItem;
    }
    const responsaveis = (await ler(CHAVE_RESPONSAVEIS)) || {};
    const frequencias  = (await ler(CHAVE_FREQUENCIAS))  || {};
    return res.json({ ok: true, resumo: resultado, setores: SETORES, itensPorSetor: ITENS_POR_SETOR, limiteDias: LIMITE_DIAS, responsaveis, frequencias });
  }

  /* ---------- GET: agenda do dia (v3.21.0) ---------- */
  if (req.method === "GET" && req.query.hoje === "1") {
    const hoje = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.data || "")) ? req.query.data : spISO(new Date());
    const tarefas = await montarAgenda(hoje);
    return res.json({ ok: true, hoje, tarefas });
  }
  /* ---------- GET: configuração da agenda (dia/mês + instruções) ---------- */
  if (req.method === "GET" && req.query.agenda === "1") {
    const [agSalva, instSalvas, freqSalvas] = await Promise.all([ler(CHAVE_AGENDA), ler(CHAVE_INSTRUCOES), ler(CHAVE_FREQUENCIAS)]);
    const agP = agendaPadrao(), out = {};
    Object.keys(ITENS_POR_SETOR).forEach((setor) => {
      out[setor] = ITENS_POR_SETOR[setor].map((it) => ({
        id: it.id, nome: it.nome, freq: (freqSalvas && freqSalvas[setor] && freqSalvas[setor][it.id]) || it.freq,
        ...agP[setor][it.id], ...((agSalva && agSalva[setor] && agSalva[setor][it.id]) || {}),
        instrucao: (instSalvas && instSalvas[setor] && instSalvas[setor][it.id]) || instrucaoPadrao(it.nome),
        gatilho: (GATILHOS[setor] && GATILHOS[setor][it.id]) ? GATILHO_TXT[GATILHOS[setor][it.id]] : "",
      }));
    });
    return res.json({ ok: true, agenda: out, setores: SETORES });
  }
  /* ---------- GET: cumprimento da semana ---------- */
  if (req.method === "GET" && req.query.semana === "1") {
    const hoje = spISO(new Date()), seg = segundaDe(hoje);
    let previstas = 0, feitas = 0; const porResp = {}, atrasadas = [];
    const tarefasHoje = await montarAgenda(hoje);
    // previstas da semana = ocorrências de seg..hoje; feitas = registro no dia ou depois
    const setores = Object.keys(SETORES);
    const [regs, freqSalvas, agSalva, respSalvos] = await Promise.all([lerVarios(setores.map(chaveSetor)), ler(CHAVE_FREQUENCIAS), ler(CHAVE_AGENDA), ler(CHAVE_RESPONSAVEIS)]);
    const agP = agendaPadrao();
    setores.forEach((setor, si) => {
      const resp = (respSalvos && respSalvos[setor]) || SETORES[setor].responsavel;
      (ITENS_POR_SETOR[setor] || []).forEach((it) => {
        const freq = (freqSalvas && freqSalvas[setor] && freqSalvas[setor][it.id]) || it.freq;
        if (freq === "a_cada_uso" || freq === "eventual") return;
        const ag = { ...agP[setor][it.id], ...((agSalva && agSalva[setor] && agSalva[setor][it.id]) || {}) };
        for (let d = seg; d <= hoje; d = somaDias(d, 1)) {
          if (d < AGENDA_INICIO || !ehOcorrencia(d, freq, ag)) continue;
          previstas++; const pr = porResp[resp] = porResp[resp] || { previstas: 0, feitas: 0 }; pr.previstas++;
          const ok = (regs[si] || []).some((r) => r.item === it.id && spISO(new Date(r.em)) >= d);
          if (ok) { feitas++; pr.feitas++; }
        }
      });
    });
    tarefasHoje.filter((t) => t.status === "atrasada").forEach((t) => atrasadas.push(t));
    return res.json({ ok: true, previstas, feitas, porResp, atrasadas });
  }

  /* ---------- GET: registros de um setor ---------- */
  if (req.method === "GET") {
    const setor = (req.query.setor || "").trim();
    if (!SETORES[setor]) return erro(res, 400, "Setor inválido.");
    const registros = (await ler(chaveSetor(setor))) || [];
    registros.sort((a, b) => (b.em > a.em ? 1 : -1));
    return res.json({ ok: true, setor, registros, itens: ITENS_POR_SETOR[setor] || [], limiteDias: LIMITE_DIAS });
  }

  /* ---------- POST ---------- */
  const dados = corpo(req);

  /* -- registrar -- */
  if (dados.acao === "registrar") {
    const setor    = (dados.setor || "").trim();
    const item     = (dados.item  || "").trim();
    const freq     = (dados.periodicidade || "eventual").trim();
    const obs      = (dados.obs   || "").trim();
    const feitoPor = (dados.feitoPor || sessao.login).trim();

    if (!SETORES[setor]) return erro(res, 400, "Setor inválido.");
    if (!item)           return erro(res, 400, "Item obrigatório.");

    // Data do registro: aceita data retroativa enviada pelo cliente (campo `em`)
    // Validações: deve ser ISO válida, não futura, máximo 90 dias atrás
    let emISO = new Date().toISOString();
    if (dados.em) {
      const dataEnviada = new Date(dados.em);
      if (isNaN(dataEnviada.getTime())) {
        return erro(res, 400, "Data inválida.");
      }
      const agora = Date.now();
      if (dataEnviada.getTime() > agora + 60_000) {
        return erro(res, 400, "Data não pode ser futura.");
      }
      const limitePasado = agora - 90 * 24 * 60 * 60 * 1000; // 90 dias
      if (dataEnviada.getTime() < limitePasado) {
        return erro(res, 400, "Data retroativa muito antiga (máximo 90 dias).");
      }
      emISO = dataEnviada.toISOString();
    }

    const registros = (await ler(chaveSetor(setor))) || [];
    const novo = {
      id: novoId(),
      setor, item,
      periodicidade: freq,
      obs,
      feitoPor,
      nomeFeitoPor: sessao.nome || sessao.login,
      em: emISO,
    };
    registros.push(novo);
    if (registros.length > 300) registros.splice(0, registros.length - 300);
    await gravar(chaveSetor(setor), registros);
    return res.json({ ok: true, registro: novo });
  }

  /* -- salvarAgenda (dia da semana / mês + instruções) -- */
  if (dados.acao === "salvarAgenda") {
    if (!["admin","gestor"].includes(sessao.papel)) return erro(res, 403, "Apenas admin ou gestor.");
    const ag = (await ler(CHAVE_AGENDA)) || {}, inst = (await ler(CHAVE_INSTRUCOES)) || {};
    Object.entries(dados.agenda || {}).forEach(([setor, itens]) => {
      if (!ITENS_POR_SETOR[setor]) return;
      Object.entries(itens || {}).forEach(([itemId, v]) => {
        if (!ITENS_POR_SETOR[setor].find((x) => x.id === itemId)) return;
        const dia = Math.max(1, Math.min(6, Number(v.dia) || 1)), mes = Math.max(1, Math.min(12, Number(v.mes) || 1)), semana = Math.max(1, Math.min(4, Number(v.semana) || 1));
        (ag[setor] = ag[setor] || {})[itemId] = { dia, semana, mes };
        if (typeof v.instrucao === "string") (inst[setor] = inst[setor] || {})[itemId] = v.instrucao.trim().slice(0, 1200);
      });
    });
    await gravar(CHAVE_AGENDA, ag); await gravar(CHAVE_INSTRUCOES, inst);
    return res.json({ ok: true });
  }

  /* -- salvarFrequencias -- */
  if (dados.acao === "salvarFrequencias") {
    if (!["admin","gestor"].includes(sessao.papel))
      return erro(res, 403, "Apenas admin ou gestor podem alterar frequências.");
    const freqs = dados.frequencias;
    if (!freqs || typeof freqs !== "object") return erro(res, 400, "Dados inválidos.");
    const freqsValidas = ["diaria","semanal","quinzenal","mensal","anual","a_cada_uso","eventual"];
    // Validar e filtrar
    const mapaFiltrado = {};
    for (const [setor, itens] of Object.entries(freqs)) {
      if (!ITENS_POR_SETOR[setor]) continue;
      mapaFiltrado[setor] = {};
      for (const [itemId, freq] of Object.entries(itens)) {
        const itemValido = ITENS_POR_SETOR[setor].find(function(it){ return it.id === itemId; });
        if (itemValido && freqsValidas.includes(freq)) {
          mapaFiltrado[setor][itemId] = freq;
        }
      }
    }
    // Merge com frequências já salvas para não perder outros setores
    const existentes = (await ler(CHAVE_FREQUENCIAS)) || {};
    for (const [setor, itens] of Object.entries(mapaFiltrado)) {
      existentes[setor] = Object.assign(existentes[setor] || {}, itens);
    }
    await gravar(CHAVE_FREQUENCIAS, existentes);
    return res.json({ ok: true, frequencias: existentes });
  }

  /* -- salvarResponsaveis -- */
  if (dados.acao === "salvarResponsaveis") {
    if (!["admin","gestor"].includes(sessao.papel))
      return erro(res, 403, "Apenas admin ou gestor podem alterar responsáveis.");
    const mapa = dados.responsaveis;
    if (!mapa || typeof mapa !== "object") return erro(res, 400, "Dados inválidos.");
    // Aceitar apenas setores conhecidos
    const mapaFiltrado = {};
    for (const [setor, nome] of Object.entries(mapa)) {
      if (SETORES[setor] && typeof nome === "string" && nome.trim()) {
        mapaFiltrado[setor] = nome.trim();
      }
    }
    await gravar(CHAVE_RESPONSAVEIS, mapaFiltrado);
    return res.json({ ok: true, responsaveis: mapaFiltrado });
  }

  /* -- remover -- */
  if (dados.acao === "remover") {
    const setor = (dados.setor || "").trim();
    const id    = (dados.id    || "").trim();
    if (!SETORES[setor]) return erro(res, 400, "Setor inválido.");
    if (!["admin","gestor"].includes(sessao.papel))
      return erro(res, 403, "Apenas admin ou gestor podem remover.");
    const registros = (await ler(chaveSetor(setor))) || [];
    await gravar(chaveSetor(setor), registros.filter((r) => r.id !== id));
    return res.json({ ok: true });
  }

  return erro(res, 400, "Ação desconhecida.");
});
