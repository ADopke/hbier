import { ler, gravar, lerVarios, exigirLogin, corpo, erro, protegido } from "./_lib.js";

/* ==================================================================
   /api/tanques
   Gerencia o estado dos tanques da cervejaria HBier.
   Os tanques são fixos no código; apenas observações e dados extras
   são persistidos no Redis.
   ================================================================== */

const CHAVE_OBS    = "tanques:obs";      // { tq01: { obs, atualizadoPor, em }, ... }
const CHAVE_MANUAL = "tanques:manual";   // sobrescritas manuais de situação (raro)
const CHAVE_HIST   = (id) => `tanques:historico:${id}`;  // array de lotes encerrados por tanque
const CHAVE_AUDIT  = "tanques:auditoria"; // log de ações críticas (zerado, desfazerZerado, marcarLivre)

// Cadastro fixo dos tanques
export const TANQUES = [
  { id: "tq01", nome: "TQ01", capacidade: 8000  },
  { id: "tq02", nome: "TQ02", capacidade: 8000  },
  { id: "tq03", nome: "TQ03", capacidade: 8000  },
  { id: "tq04", nome: "TQ04", capacidade: 9000  },
  { id: "tq05", nome: "TQ05", capacidade: 14000 },
  { id: "tq06", nome: "TQ06", capacidade: 2000  },
  { id: "tq07", nome: "TQ07", capacidade: 3000  },
  { id: "tq08", nome: "TQ08", capacidade: 1000  },
];

// Mapa para lookup rápido por nome (ex: "TQ01" → objeto)
const TANQUES_POR_NOME = {};
TANQUES.forEach(t => { TANQUES_POR_NOME[t.nome.toUpperCase()] = t; });

export default protegido(async function handler(req, res) {
  const sessao = await exigirLogin(req, res);
  if (!sessao) return;

  /* ── GET: retorna estado atual de todos os tanques ─────────────── */
  if (req.method === "GET") {
    /* ── v3.22.1: linha do tempo com histórico (todos os lotes de todos os tanques num período) ── */
    if (req.query.linhaTempo === "1") {
      const okD = (x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x || ""));
      const hojeL = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
      const soma = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
      const seg = (iso) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
      const de = okD(req.query.de) ? req.query.de : soma(hojeL, -7), ate = okD(req.query.ate) ? req.query.ate : soma(hojeL, 35);
      // lê de 8 semanas antes do início (lotes que já estavam no tanque) até o fim; no máximo ~80 semanas
      const semanas = []; let sm = seg(soma(de, -56));
      while (sm <= ate && semanas.length < 80) { semanas.push(sm); sm = soma(sm, 7); }
      const progs = await lerVarios(semanas.map((x) => `prog:${x}`));
      const hists = await lerVarios(TANQUES.map((t) => CHAVE_HIST(t.id)));
      const OFF = { Segunda: 0, "Terça": 1, Quarta: 2, Quinta: 3, Sexta: 4, "Sábado": 5, Domingo: 6 };
      const brs = [], ultEnv = {}, vistos = new Set();
      semanas.forEach((x, i) => {
        const d = progs[i]; const itens = Array.isArray(d) ? d : (d && d.itens) || [];
        itens.forEach((it) => {
          const dia = it.dataISO || (it.dia && OFF[it.dia] != null ? soma(x, OFF[it.dia]) : x);
          if (it.tipo === "brassagem" && it.tanque) {
            const k = it.id || (it.lote + dia); if (vistos.has(k)) return; vistos.add(k);
            brs.push({ tanque: String(it.tanque).toUpperCase().replace(/[-\s]/g, ""), lote: it.lote || "", estilo: it.estilo || "", ini: dia,
              feita: !!(it.resultado && it.resultado.em), volume: (it.resultado && it.resultado.volume) || it.volPrev || "", og: (it.resultado && it.resultado.og) || "" });
          }
          if (it.tipo === "envase" && it.lote && it.resultado && (it.resultado.qtdEnvasada || it.resultado.litrosFim)) {
            const L = String(it.lote).trim().toUpperCase(); if (!ultEnv[L] || dia > ultEnv[L]) ultEnv[L] = dia;
          }
        });
      });
      const enc = {};
      (hists || []).forEach((h) => (h || []).forEach((z) => {
        if (!z || !z.lote) return; const L = String(z.lote).trim().toUpperCase();
        const d = z.encerradoEm ? new Date(new Date(z.encerradoEm).getTime() - 3 * 3600000).toISOString().slice(0, 10) : "";
        if (d && (!enc[L] || d > enc[L].em)) enc[L] = { em: d, quebra: z.quebraTanque, envasado: z.totalEnvasado };
      }));
      const porTq = {};
      brs.forEach((b) => (porTq[b.tanque] = porTq[b.tanque] || []).push(b));
      const segs = [];
      Object.keys(porTq).forEach((tq) => {
        const l = porTq[tq].sort((a, b) => a.ini.localeCompare(b.ini));
        l.forEach((b, i) => {
          if (l.slice(0, i).some((x) => String(x.lote).trim().toUpperCase() === String(b.lote).trim().toUpperCase())) return; // mesmo lote em 2 dias
          const L = String(b.lote).trim().toUpperCase(), prox = l.slice(i + 1).find((x) => String(x.lote).trim().toUpperCase() !== L);
          let fim = null, status;
          if (!b.feita && b.ini > hojeL) status = "previsto";
          else if (enc[L]) { status = "encerrado"; fim = enc[L].em; }
          else if (prox && (prox.feita || prox.ini <= hojeL)) { status = "encerrado"; fim = ultEnv[L] && ultEnv[L] < prox.ini ? ultEnv[L] : soma(prox.ini, -1); }
          else status = "atual";
          segs.push({ tanque: tq, lote: b.lote, estilo: b.estilo, ini: b.ini, fim, status, volume: b.volume, og: b.og,
            ultEnvase: ultEnv[L] || "", quebra: enc[L] ? enc[L].quebra : null });
        });
      });
      return res.json({ ok: true, de, ate, hoje: hojeL, segs: segs.filter((x) => (x.fim || "9999") >= de && x.ini <= ate) });
    }
    const obs    = (await ler(CHAVE_OBS))    || {};
    const manual = (await ler(CHAVE_MANUAL)) || {};

    // Buscar 26 semanas para trás + 12 semanas para frente (~3 meses futuros)
    const semanas = [];
    const hoje = new Date();
    // segunda-feira da semana atual
    const dowHoje = hoje.getDay();
    const diffHoje = dowHoje === 0 ? -6 : 1 - dowHoje;
    const segAtual = new Date(hoje);
    segAtual.setDate(segAtual.getDate() + diffHoje);

    for (let i = -12; i < 26; i++) {   // negativo = futuro, positivo = passado
      const d = new Date(segAtual);
      d.setDate(d.getDate() - i * 7);
      const ch = d.toISOString().slice(0, 10);
      semanas.push(ch);
    }

    // Importar dinamicamente para não criar dependência circular em prod
    // (prog.js já exporta sua lógica via Redis; aqui lemos diretamente)
    const CHAVE_PROG        = (sem) => `prog:${sem}`;
    const CHAVE_PROG_BARRIL = (sem) => `prog:barril:${sem}`;  // mesma chave que api/prog.js grava

    // Coletar todos os itens de brassagem, envase e barril
    const brassagens = []; // { tanque, lote, estilo, em, volume, og, tanqueFinalizado, semana }
    const envases    = []; // { tanqueOrigem, lote, estilo, formato, qtd, em, semana }
    const movimentos = []; // histórico completo: { tipo, tanque, lote, estilo, em, dataISO, descricao, semana }

    await Promise.all(semanas.map(async (sem) => {
      try {
        // Lê itens de programação e barreis em paralelo
        const [dados, dadosBarreis] = await Promise.all([
          ler(CHAVE_PROG(sem)),
          ler(CHAVE_PROG_BARRIL(sem)),
        ]);
        const itens = Array.isArray(dados) ? dados : (dados && dados.itens ? dados.itens : []);
        // dadosBarreis pode ser:
        //   - array direto de registros
        //   - objeto { "barril-{sem}": [...] }   (formato retornado pela API /prog)
        //   - null/undefined (semana sem barreis)
        let barreisSem = [];
        if (Array.isArray(dadosBarreis)) {
          barreisSem = dadosBarreis;
        } else if (dadosBarreis && typeof dadosBarreis === "object") {
          // pega todos os arrays dentro do objeto
          barreisSem = Object.values(dadosBarreis).flat();
        }

        itens.forEach(it => {
          if (it.tipo === "brassagem") {
            const temResultado = it.resultado && it.resultado.em;
            // Sempre usa a data prevista (dataISO) como referência para contagem de dias
            const dataRef = it.dataISO || sem;
            if (!it.tanque) return;
            const tanqueNorm = (it.tanque || "").toUpperCase().replace(/[-\s]/g, "");
            const dataISO = (it.dataISO || sem);
            const hoje = new Date().toISOString().slice(0, 10);
            const ehFutura = dataISO > hoje;
            const ehHoje   = dataISO === hoje;
            const planejada     = !temResultado && ehFutura;
            const previstahoje  = !temResultado && ehHoje;
            brassagens.push({
              id:               it.id        || "",
              tanque:           tanqueNorm,
              lote:             it.lote      || "",
              estilo:           it.estilo    || "",
              em:               dataRef,
              volume:           temResultado ? (it.resultado.volume || it.volPrev || "") : (it.volPrev || ""),
              og:               temResultado ? (it.resultado.og || "") : "",
              tanqueFinalizado: temResultado ? !!it.resultado.tanqueFinalizado : false,
              planejada,
              previstahoje,
              semana:           sem,
              checks:           it.checks    || {},
            });
            // Adiciona brassagem ao histórico de movimentos
            if (temResultado || ehHoje || !ehFutura) {
              movimentos.push({
                tipo:      "brassagem",
                tanque:    tanqueNorm,
                lote:      it.lote    || "",
                estilo:    it.estilo  || "",
                em:        dataRef,
                dataISO:   dataISO,
                volume:    temResultado ? (it.resultado.volume || it.volPrev || "") : (it.volPrev || ""),
                semana:    sem,
              });
            }
          }
          if (it.tipo === "envase") {
            const tanqueNorm = (it.tanqueOrigem || "").toUpperCase().replace(/[-\s]/g, "");
            const emEnvase = it.dataISO || sem;
            // Inclui mesmo sem resultado para mostrar previsões; filtramos depois no histórico
            const temResultado = !!(it.resultado && (it.resultado.qtdEnvasada || it.resultado.litrosFim));
            if (temResultado) {
              envases.push({
                tanqueOrigem:  tanqueNorm,
                lote:          it.lote          || "",
                estilo:        it.estilo        || "",
                formato:       it.formato       || "",
                qtd:           it.resultado.qtdEnvasada || it.qtd || "",
                litrosInicio:  it.resultado.litrosInicio  || "",
                litrosFim:     it.resultado.litrosFim     || "",
                litrosUsadosPET: it.resultado.litrosUsadosPET ?? "",
                excessoMl:     it.resultado.excessoMl     ?? "",
                em:            it.resultado.em  || it.resultado.emReal || "",
                semana:        sem,
              });
            }
            movimentos.push({
              tipo:        "envase",
              id:          it.id      || "",
              tanque:      tanqueNorm,
              lote:        it.lote    || "",
              estilo:      it.estilo  || "",
              em:          emEnvase,
              dataISO:     emEnvase,
              formato:     it.formato || "",
              qtd:         it.resultado ? (it.resultado.qtdEnvasada || it.qtd || "") : "",
              qtdPrev:     it.qtd || "",
              litrosInicio:it.resultado ? (it.resultado.litrosInicio || "") : "",
              litrosFim:   it.resultado ? (it.resultado.litrosFim    || "") : "",
              litrosUsadosPET: it.resultado ? (it.resultado.litrosUsadosPET ?? "") : "",
              excessoMl:   it.resultado ? (it.resultado.excessoMl    ?? "") : "",
              diferencaRegua: it.resultado ? (it.resultado.diferencaRegua || 0) : 0,
              reguaValidada:  it.resultado ? (it.resultado.reguaValidada || null) : null,
              resEm:          it.resultado ? (it.resultado.em || it.resultado.emReal || "") : "",   // horário do lançamento do resultado
              temResultado,
              semana:      sem,
            });
          }
        });

        // Barreis — chave separada `prog:barril-{sem}` → array de registros
        barreisSem.forEach(reg => {
          const tanqueNorm = (reg.tanque || "").toUpperCase().replace(/[-\s]/g, "");
          if (!tanqueNorm) return;
          // Determinar dataISO a partir do campo dataISO ou do dia da semana
          let dataISO = reg.dataISO || "";
          if (!dataISO && reg.dia) {
            const DIAS = {"Segunda":0,"Terça":1,"Quarta":2,"Quinta":3,"Sexta":4,"Sábado":5,"Domingo":6};
            const off = DIAS[reg.dia];
            if (off !== undefined) {
              const d = new Date(sem + "T00:00:00");
              d.setDate(d.getDate() + off);
              dataISO = d.toISOString().slice(0, 10);
            }
          }
          if (!dataISO) dataISO = sem;
          const linhasDesc = (reg.linhas || []).map(l =>
            `${l.formato} × ${l.qtd}`
          ).join(", ");
          movimentos.push({
            tipo:      "barril",
            tanque:    tanqueNorm,
            lote:      reg.lote    || "",
            estilo:    reg.produto || "",
            em:        dataISO,
            dataISO:   dataISO,
            linhas:    reg.linhas  || [],
            totalL:    reg.total   || 0,
            lancadoEm: reg.em      || "",   // horário em que o barril foi lançado
            descricao: linhasDesc,
            semana:    sem,
          });
        });
      } catch (_) { /* semana sem dados */ }
    }));

    // Ler fichas dos lotes ativos para determinar se há log de maturação
    // (fonte de verdade: a presença de linhas em maturLog na ficha)
    const lotesAtivos = [...new Set(
      brassagens
        .filter(b => (!b.planejada || b.previstahoje) && b.lote)   // v3.19.4: inclui a brassagem de hoje (enchimento por batelada)
        .map(b => b.lote)
    )];
    const cfgPlan = (await ler("config:planejamento")) || {};
    const cicloDiasCfg = Number(cfgPlan.cicloDias) > 0 ? Number(cfgPlan.cicloDias) : 15;
    const fichasAtivas = {};
    if (lotesAtivos.length) {
      const chavesFichas = lotesAtivos.map(l => `ficha:${l}`);
      const valoresFichas = await lerVarios(chavesFichas);
      lotesAtivos.forEach((lote, i) => {
        fichasAtivas[lote] = valoresFichas[i] || null;
      });
    }

    // Para cada tanque, encontrar a brassagem mais recente não finalizada
    function diasDesde(isoStr) {
      if (!isoStr) return null;
      const d = new Date(isoStr);
      const h = new Date();
      d.setHours(0, 0, 0, 0);
      h.setHours(0, 0, 0, 0);
      return Math.floor((h - d) / 86400000);
    }

    // v3.20.0 — lotes já encerrados (histórico de zerados + marcados "já zerado") p/ detectar lote anterior aberto
    const histTodos = await lerVarios(TANQUES.map((t) => CHAVE_HIST(t.id)));
    const lotesFechadosMan = (await ler("tanques:lotesFechados")) || [];
    const lotesEncerrados = new Set(lotesFechadosMan.map((x) => String(x.lote || "").trim().toUpperCase()));
    (histTodos || []).forEach((h) => (h || []).forEach((x) => { if (x && x.lote) lotesEncerrados.add(String(x.lote).trim().toUpperCase()); }));
    const hojeSP = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

    const tanquesEstado = TANQUES.map(tq => {
      const nomeUp = tq.nome.toUpperCase();

      // brassagem com resultado mais recente = o que está no tanque agora
      // (nova brassagem substitui automaticamente a anterior — sem precisar "finalizar")
      const brass = brassagens
        .filter(b => b.tanque === nomeUp && !b.planejada && !b.previstahoje)
        .sort((a, b) => b.em.localeCompare(a.em))[0] || null;

      // brassagem prevista para hoje (sem resultado ainda)
      const brassHoje = brassagens
        .filter(b => b.tanque === nomeUp && b.previstahoje)
        .sort((a, b) => a.em.localeCompare(b.em))[0] || null;

      // brassagem finalizada mais recente (para histórico)
      const brassFinalizada = brassagens
        .filter(b => b.tanque === nomeUp && b.tanqueFinalizado)
        .sort((a, b) => b.em.localeCompare(a.em))[0] || null;

      // Estágio — baseado no estado atual
      // Fluxo: maturando → pronto (manual) → livre (manual "zerado")
      // Override "livre/zerado" cede para brassagem real ou prevista hoje
      const overrideAtivo = manual[tq.id] && manual[tq.id].estagio;
      const overrideEhLivre = overrideAtivo && (manual[tq.id].estagio === "livre");
      // v3.20.0 — "pronto" vale só para o lote marcado: uma brassagem nova no tanque derruba o "pronto" antigo
      const prontoBruto = overrideAtivo && (manual[tq.id].estagio === "pronto");
      const prontoLote = prontoBruto ? String(manual[tq.id].lote || "").trim().toUpperCase() : "";
      const prontoDia = prontoBruto && manual[tq.id].em ? new Date(new Date(manual[tq.id].em).getTime() - 3 * 3600000).toISOString().slice(0, 10) : "";
      const outroLote = (b) => b && (!prontoLote || String(b.lote || "").trim().toUpperCase() !== prontoLote);
      const brassHojeTmp = brassagens.filter(b => b.tanque === nomeUp && b.previstahoje)[0] || null;
      const brassNovaPosPronto = (outroLote(brassHojeTmp)) || (brass && prontoDia && brass.em > prontoDia && outroLote(brass));
      const overrideEhPronto = prontoBruto && !brassNovaPosPronto;
      const overrideEhZerado = overrideEhLivre && !!(manual[tq.id].zerado);
      // Brassagem realizada DEPOIS do zerado (mesmo dia ou posterior, horário de Brasília):
      // só ela desfaz o zerado. Brassagens anteriores ao zerado são o lote que foi esvaziado.
      const zeradoDia = overrideEhZerado && manual[tq.id].em
        ? new Date(new Date(manual[tq.id].em).getTime() - 3 * 3600000).toISOString().slice(0, 10)
        : null;
      const brassPosZerado = overrideEhZerado && brass && zeradoDia && brass.em >= zeradoDia ? brass : null;
      const zeradoVigente = overrideEhZerado && !brassPosZerado;

      // próximas brassagens planejadas (ainda não realizadas, futuras) — todas, ordenadas por data
      // Quando o tanque está zerado, inclui também a brassagem de hoje (previstahoje)
      // para que ela apareça em PRÓXIMO mesmo no dia em que foi planejada
      const proximasBrassagensTodas = brassagens
        // a brassagem de hoje que já aparece em AGORA (brassHoje) não se repete em PRÓXIMO
        .filter(b => b.tanque === nomeUp && b !== brassHoje && (b.planejada || (b.previstahoje && overrideEhZerado)))
        .sort((a, b) => a.em.localeCompare(b.em));
      const proximaBrass = proximasBrassagensTodas[0] || null;
      // "pronto" sempre tem prioridade; "zerado" sobrepõe brassagens antigas mas cede para brassagem de hoje
      // ou para brassagem com resultado (realizou a brassagem no dia → auto-limpa o zerado visualmente);
      // "livre manual" cede se há brassagem ativa
      const usarOverride = overrideEhPronto || (zeradoVigente && !brassHoje) || (overrideEhLivre && !brass && !brassHoje);

      let estagio, estagioLabel, estagioIcone, estagioCorBg, estagioCorBorda;
      let maturacaoInicio = null; // declarado aqui para ficar acessível fora do bloco else
      if (usarOverride) {
        estagio       = manual[tq.id].estagio;
        estagioLabel  = manual[tq.id].estagioLabel  || estagio;
        estagioIcone  = manual[tq.id].estagioIcone  || "📌";
        if (estagio === "pronto") {
          estagioCorBg  = "#DCFCE7";
          estagioCorBorda = "#4ADE80";
        } else if (estagio === "livre") {
          estagioCorBg  = "#F0FDF4";
          estagioCorBorda = "#22C55E";
        } else {
          estagioCorBg  = "#F5F5F5";
          estagioCorBorda = "#999";
        }
      } else if (brassHoje) {
        // brassagem de hoje tem prioridade máxima — substitui qualquer brassagem anterior
        estagio       = "brassagem";
        estagioLabel  = "Brassagem prevista";
        estagioIcone  = "🔥";
        estagioCorBg  = "#FEF3C7";
        estagioCorBorda = "#B45309";
      } else if (!brass) {
        estagio       = "livre";
        estagioLabel  = "Livre";
        estagioIcone  = "✅";
        estagioCorBg  = "#F0FDF4";
        estagioCorBorda = "#22C55E";
      } else {
        const dias = diasDesde(brass.em);
        const DIAS_CRITICO = cicloDiasCfg;   // configurável no planejador (config:planejamento)
        // Fonte de verdade: ficha do lote atual tem linhas de maturação?
        const fichaLote = brass.lote ? (fichasAtivas[brass.lote] || null) : null;
        const maturLog  = fichaLote && Array.isArray(fichaLote.maturLog) ? fichaLote.maturLog : [];
        const temMaturacao = maturLog.length > 0;
        // Data de início de maturação = data/hora da 1ª linha do maturLog (col 0)
        maturacaoInicio = temMaturacao && maturLog[0] && maturLog[0][0]
          ? maturLog[0][0]   // datetime-local da primeira linha: "YYYY-MM-DDTHH:mm"
          : (manual[tq.id] && manual[tq.id].maturacaoInicioISO ? manual[tq.id].maturacaoInicioISO : null);
        if (dias !== null && dias >= DIAS_CRITICO && !temMaturacao) {
          estagio       = "critico";
          estagioLabel  = "Maturando — atenção";
          estagioIcone  = "🚨";
          estagioCorBg  = "#FEF2F2";
          estagioCorBorda = "#DC2626";
        } else if (temMaturacao) {
          estagio       = "maturando";
          estagioLabel  = "Maturando";
          estagioIcone  = "🧊";
          estagioCorBg  = "#EFF6FF";
          estagioCorBorda = "#3B82F6";
        } else {
          estagio       = "fermentando";
          estagioLabel  = "Fermentando";
          estagioIcone  = "🍺";
          estagioCorBg  = "#FFFBEB";
          estagioCorBorda = "#F59E0B";
        }
      }

      // referência de conteúdo: brassagem de hoje tem prioridade sobre anterior em maturação
      // quando o tanque foi zerado sem brassagem realizada, ignorar brassagens antigas
      // mas se já há resultado (brass), mostrar normalmente
      const refBrass = zeradoVigente ? (brassHoje || null) : (brassHoje || brass || null);
      const ref = refBrass;

      // envases vinculados ao lote da brassagem atual (para exibição)
      const envase = brass && !brassHoje && !zeradoVigente
        ? envases
            .filter(e => e.lote && brass.lote && e.lote === brass.lote)
            .sort((a, b) => b.em.localeCompare(a.em))[0] || null
        : null;

      const diasTanque = brass && !brassHoje && !zeradoVigente ? diasDesde(brass.em) : null;

      // Cálculo de dias separados: fermentação vs maturação
      // maturacaoInicio já foi calculado acima a partir da ficha (1ª linha do maturLog)
      let diasFermentando = null, diasMaturando = null;
      if (brass && !brassHoje && !zeradoVigente) {
        if (maturacaoInicio) {
          // Fermentação: do brassado ao início de maturação
          const maturDate = new Date(maturacaoInicio);
          const brassDate = new Date(brass.em + "T00:00:00");
          diasFermentando = Math.max(0, Math.floor((maturDate - brassDate) / 86400000));
          // Maturação: do início de maturação até hoje
          diasMaturando = diasDesde(maturDate.toISOString().slice(0, 10));
        } else {
          // Apenas fermentando — ainda não entrou em maturação
          diasFermentando = diasTanque;
          diasMaturando   = null;
        }
      }

      return {
        id:           tq.id,
        nome:         tq.nome,
        capacidade:   tq.capacidade,
        estagio,
        estagioLabel,
        estagioIcone,
        estagioCorBg,
        estagioCorBorda,
        lote:         ref ? ref.lote   : "",
        estilo:       ref ? ref.estilo : "",
        volume:       ref ? ref.volume : "",
        volExtra:     manual[tq.id] ? (parseFloat(manual[tq.id].volExtra) || 0) : 0,
        volExtraLog:  manual[tq.id] ? (manual[tq.id].volExtraLog || []) : [],
        og:           ref && !brassHoje ? (brass ? brass.og : "") : "",
        // v3.19.4 — brassagem de hoje: litros já transferidos pelas bateladas lançadas na ficha
        loteAberto: (function () {
          const atual = brassHoje || brass; if (!atual || !atual.lote) return null;
          const L = String(atual.lote).trim().toUpperCase();
          const prev = brassagens
            .filter(b => b.tanque === nomeUp && !b.planejada && !b.previstahoje && b.lote && String(b.lote).trim().toUpperCase() !== L && b.em <= atual.em)
            .sort((a, b) => b.em.localeCompare(a.em))[0];
          if (!prev) return null;
          const P = String(prev.lote).trim().toUpperCase();
          if (lotesEncerrados.has(P)) return null;
          if (overrideEhZerado && zeradoDia && zeradoDia >= prev.em) return null;
          const dias = Math.floor((new Date(hojeSP) - new Date(prev.em.slice(0, 10))) / 86400000);
          if (dias > 75) return null;   // antigo demais: provavelmente encerrado antes do histórico existir
          return { lote: prev.lote, estilo: prev.estilo, volume: prev.volume, og: prev.og, em: prev.em, id: prev.id, semana: prev.semana };
        })(),
        brassEmCurso: (function () {
          if (!brassHoje || !brassHoje.lote) return null;
          const f = fichasAtivas[brassHoje.lote]; const bats = (f && f.bateladas) || [];
          let litros = 0, lancadas = 0;
          bats.forEach((b) => { const v = Number(b && b.volResult); if (v > 0) { litros += v; lancadas++; } });
          // etapa gravada pela ficha (v3.20.1+); sem ela, deduz pelos horários na ordem dos campos
          // (batelada 1 tem "Hora acion. caldeira" a mais no início → desloca 1)
          const etapaDe = (b) => {
            if (b && b.estagio != null && b.estagio !== "") return Number(b.estagio) || 0;
            const v = (b && Array.isArray(b.volumes)) ? b.volumes : []; const off = v.length >= 38 ? 1 : 0;
            let e = 0; [0, 8, 14, 24, 25].forEach((ix, k) => { if (String(v[ix + off] || "").trim()) e = k + 1; });
            return e;
          };
          // OG real (no tanque): 36º campo da batelada 1, 35º das demais
          const ogDe = (b) => { const v = (b && Array.isArray(b.volumes)) ? b.volumes : []; const off = v.length >= 38 ? 1 : 0; return String(v[34 + off] || "").trim(); };
          const etapas = bats.map((b, i) => ({ n: i + 1, etapa: etapaDe(b), litros: Number(b && b.volResult) || 0, og: ogDe(b) }));
          return { bateladas: bats.length, lancadas, litros, etapas, previsto: Number(String(brassHoje.volume || "").replace(",", ".")) || 0 };
        })(),
        diasTanque,
        diasFermentando,
        diasMaturando,
        maturacaoInicioISO: maturacaoInicio || null,
        // Última leitura de temperatura (ferm/matur) do lote atual — alerta de leitura atrasada
        ultimaLeitura: (function () {
          if (!ref || !ref.lote || brassHoje) return null;
          const f = fichasAtivas[ref.lote] || null; if (!f) return { em: null, horas: null };
          let ult = "";
          (f.fermLog || []).forEach((r) => { const v = Array.isArray(r) ? r : (r && r.vals) || []; if (v[0] && (v[3] || v[1])) ult = v[0] > ult ? v[0] : ult; });
          (f.maturLog || []).forEach((r) => { const v = Array.isArray(r) ? r : (r && r.vals) || []; if (v[0] && v[2]) ult = v[0] > ult ? v[0] : ult; });
          if (!ult) return { em: null, horas: null };
          const t = new Date(String(ult).length <= 16 ? ult + ":00-03:00" : ult).getTime();
          return { em: ult, horas: isFinite(t) ? Math.max(0, Math.round((Date.now() - t) / 3600000)) : null };
        })(),
        // v3.22.0 — série para o mini gráfico do card: densidade (fermentação) e temperatura real
        serie: (function () {
          if (!ref || !ref.lote || brassHoje) return null;
          const f = fichasAtivas[ref.lote] || null; if (!f) return null;
          const num = (x) => { const n = parseFloat(String(x == null ? "" : x).replace(",", ".")); return isFinite(n) ? n : null; };
          const pts = [];
          (f.fermLog || []).forEach((r) => { const v = Array.isArray(r) ? r : (r && r.vals) || []; if (v[0] && String(v[7] || v[6] || "").indexOf("PURGA") < 0) pts.push({ t: v[0], sg: num(v[1]), temp: num(v[3]), f: "f" }); });
          (f.maturLog || []).forEach((r) => { const v = Array.isArray(r) ? r : (r && r.vals) || []; if (v[0]) pts.push({ t: v[0], sg: null, temp: num(v[2]), f: "m" }); });
          return pts.filter((p) => p.sg != null || p.temp != null).sort((a, b) => String(a.t).localeCompare(String(b.t))).slice(-24);
        })(),
        fgAlvo: (function () { if (!ref || !ref.lote || brassHoje) return ""; const f = fichasAtivas[ref.lote]; return (f && f.cabecalho && f.cabecalho.fg) || ""; })(),
        // Adições obrigatórias do lote (Clearmax Pro, Clearmax L, levedura) — lidas da Ficha de Produção
        adicoes: (function () {
          if (!ref || !ref.lote || brassHoje) return null;
          const f = fichasAtivas[ref.lote] || null;
          const pega = (k) => (f && f.adicoesTanque && f.adicoesTanque[k]) || (f && f.aplicacoes && f.aplicacoes[k]) || null;
          const item = (chave, nome, info) => {
            const a = pega(chave);
            if (!a || !a.confirmado) return { chave, nome, usado: false };
            return { chave, nome, usado: true,
              data: a.dataInp || a.data || "", hora: a.horaInp || a.hora || "",
              info: info(a), quem: a.quem || "" };
          };
          return {
            temFicha: !!f,
            itens: [
              item("clearmax",  "Clearmax Pro", a => a.doseLabel || ""),
              item("clearmaxL", "Clearmax L",   a => { const q = a.qtdInp || a.qtd || ""; return q ? q + " mL" : ""; }),
              item("lev",       "Levedura",     a => [a.cepa ? "🧬 " + a.cepa : "", a.geracao ? "G" + String(a.geracao).replace(/\D/g, "") : "", a.temp ? a.temp + "°C" : ""].filter(Boolean).join(" · ")),
            ],
          };
        })(),
        brassadoEm:   ref ? ref.em     : "",
        brassadoSem:  ref ? ref.semana : "",
        brassadoId:   ref ? ref.id     : "",
        brassadoChecks: ref ? { moagemMalte: !!(ref.checks && ref.checks.moagemMalte), cipTanque: !!(ref.checks && ref.checks.cipTanque) } : null,
        proximaBrass: proximaBrass ? {
          id:      proximaBrass.id,
          estilo:  proximaBrass.estilo,
          lote:    proximaBrass.lote,
          semana:  proximaBrass.semana,
          dataISO: proximaBrass.em,
          volPrev: proximaBrass.volume,
          checks:  { moagemMalte: !!(proximaBrass.checks && proximaBrass.checks.moagemMalte), cipTanque: !!(proximaBrass.checks && proximaBrass.checks.cipTanque) },
        } : null,
        proximasBrassagens: proximasBrassagensTodas.map(b => ({
          id:      b.id,
          estilo:  b.estilo,
          lote:    b.lote,
          semana:  b.semana,
          dataISO: b.em,
          volPrev: b.volume,
        })),
        envase:       envase ? {
          lote:    envase.lote,
          estilo:  envase.estilo,
          formato: envase.formato,
          qtd:     envase.qtd,
          em:      envase.em,
        } : null,
        historicoBrass: brassFinalizada ? {
          lote:   brassFinalizada.lote,
          estilo: brassFinalizada.estilo,
          em:     brassFinalizada.em,
        } : null,
        obs:          obs[tq.id]    || null,
        manualOverride: manual[tq.id] || null,
      };
    });

    // Montar histórico por tanque (movimentos ordenados do mais recente para o mais antigo)
    // Inclui cálculo de "dias no tanque" no momento de cada envase/barril
    function diasEntreIso(dataInicio, dataFim) {
      if (!dataInicio || !dataFim) return null;
      const a = new Date(dataInicio + "T00:00:00");
      const b = new Date(dataFim   + "T00:00:00");
      return Math.max(0, Math.floor((b - a) / 86400000));
    }

    // Para cada movimento de envase/barril, encontrar a brassagem do mesmo lote+tanque
    // para calcular quantos dias a cerveja tinha no tanque naquele momento
    movimentos.forEach(mov => {
      if (mov.tipo === "brassagem") return;
      const brass = brassagens
        .filter(b => b.lote && mov.lote && b.lote === mov.lote && b.tanque === mov.tanque)
        .sort((a, b) => b.em.localeCompare(a.em))[0] || null;
      mov.diasNoBrassar = brass ? diasEntreIso(brass.em, mov.dataISO) : null;
      mov.brassadoEm    = brass ? brass.em : null;
    });

    // Agrupar movimentos por tanque
    const historicoPorTanque = {};
    movimentos.forEach(mov => {
      if (!mov.tanque) return;
      if (!historicoPorTanque[mov.tanque]) historicoPorTanque[mov.tanque] = [];
      historicoPorTanque[mov.tanque].push(mov);
    });
    // Ordenar cada lista do mais recente para o mais antigo
    Object.values(historicoPorTanque).forEach(lista => {
      lista.sort((a, b) => b.dataISO.localeCompare(a.dataISO));
    });

    // Associar histórico a cada tanque
    tanquesEstado.forEach(tq => {
      const nomeNorm = tq.nome.toUpperCase().replace(/[-\s]/g, "");
      tq.historico = historicoPorTanque[nomeNorm] || [];
    });

    // Rota especial: ?acao=historico&tanqueId=tqXX
    const url = new URL(req.url, "http://x");
    if (url.searchParams.get("acao") === "historico") {
      const tanqueId = url.searchParams.get("tanqueId") || "";
      if (!TANQUES.find(t => t.id === tanqueId)) return erro(res, 400, "Tanque inválido.");
      const hist = (await ler(CHAVE_HIST(tanqueId))) || [];
      return res.json({ ok: true, historico: hist });
    }

    // Rota especial: ?acao=lotesStatus → situação de cada lote pelo tanque
    //   lote no tanque agora: estágio do tanque · lote zerado: encerrado + data do zerado
    if (url.searchParams.get("acao") === "lotesStatus") {
      const mapa = {};
      const norm = (l) => String(l || "").toUpperCase().replace(/\s+/g, " ").trim();
      const MAP_EST = { brassagem: "fermentando", fermentando: "fermentando", maturando: "maturando",
                        critico: "pronto", pronto: "pronto", envasando: "pronto" };
      const hists = await Promise.all(TANQUES.map((t) => ler(CHAVE_HIST(t.id)).then((h) => ({ t, h: h || [] }))));
      hists.forEach(({ t, h }) => {
        h.forEach((x) => {
          const k = norm(x.lote); if (!k) return;
          if (!mapa[k] || (x.encerradoEm || "") > (mapa[k].encerradoEm || ""))
            mapa[k] = { status: "encerrado", tanque: t.nome || t.id, encerradoEm: x.encerradoEm || null, fechamento: x.tipoFechamento || "" };
        });
      });
      tanquesEstado.forEach((tq) => {
        const k = norm(tq.lote); if (!k) return;
        const st = MAP_EST[tq.estagio];
        if (st) mapa[k] = { status: st, tanque: tq.nome, estagioLabel: tq.estagioLabel || "", diasTanque: tq.diasTanque || 0 };
      });
      return res.json({ ok: true, lotes: mapa });
    }

    // Rota especial: ?acao=auditoria  (admin/gestor)
    if (url.searchParams.get("acao") === "auditoria") {
      if (!["admin", "gestor"].includes(sessao.papel))
        return erro(res, 403, "Apenas admin ou gestor.");
      const audit = (await ler(CHAVE_AUDIT)) || [];
      return res.json({ ok: true, auditoria: audit });
    }

    return res.json({
      ok: true,
      tanques: tanquesEstado,
      geradoEm: new Date().toISOString(),
    });
  }

  /* ── POST: salvar observação ou sobrescrever estágio manualmente ── */
  if (req.method === "POST") {
    const dados = corpo(req);

    /* -- salvarObs -- */
    if (dados.acao === "salvarObs") {
      const { tanqueId, obs } = dados;
      if (!TANQUES.find(t => t.id === tanqueId)) return erro(res, 400, "Tanque inválido.");
      const mapa = (await ler(CHAVE_OBS)) || {};
      mapa[tanqueId] = {
        obs:           (obs || "").trim(),
        atualizadoPor: sessao.usuario || sessao.login,
        em:            new Date().toISOString(),
      };
      await gravar(CHAVE_OBS, mapa);
      return res.json({ ok: true });
    }

    /* -- limparObs -- */
    if (dados.acao === "limparObs") {
      const { tanqueId } = dados;
      if (!TANQUES.find(t => t.id === tanqueId)) return erro(res, 400, "Tanque inválido.");
      const mapa = (await ler(CHAVE_OBS)) || {};
      delete mapa[tanqueId];
      await gravar(CHAVE_OBS, mapa);
      return res.json({ ok: true });
    }

    /* -- marcarPronto (pronto para envase) -- */
    if (dados.acao === "loteJaFechado") {
      if (!["admin", "gestor"].includes(sessao.papel)) return erro(res, 403, "Apenas admin ou gestor.");
      const lote = String(dados.lote || "").trim(); if (!lote) return erro(res, 400, "lote obrigatório.");
      const lista = (await ler("tanques:lotesFechados")) || [];
      lista.unshift({ lote, tanqueId: dados.tanqueId || "", por: sessao.usuario || sessao.login, em: new Date().toISOString() });
      await gravar("tanques:lotesFechados", lista.slice(0, 300));
      return res.json({ ok: true });
    }
    if (dados.acao === "marcarPronto") {
      if (!["admin", "gestor"].includes(sessao.papel))
        return erro(res, 403, "Apenas admin ou gestor.");
      const { tanqueId } = dados;
      if (!TANQUES.find(t => t.id === tanqueId)) return erro(res, 400, "Tanque inválido.");
      const mapa = (await ler(CHAVE_MANUAL)) || {};
      mapa[tanqueId] = {
        estagio:      "pronto",
        estagioLabel: "Pronto para envase",
        estagioIcone: "🟢",
        lote:         String(dados.lote || ""),
        por:          sessao.usuario || sessao.login,
        em:           new Date().toISOString(),
      };
      await gravar(CHAVE_MANUAL, mapa);
      return res.json({ ok: true });
    }

    /* -- marcarLivre (sobrescrever manualmente) -- */
    if (dados.acao === "marcarLivre") {
      if (!["admin", "gestor"].includes(sessao.papel))
        return erro(res, 403, "Apenas admin ou gestor.");
      const { tanqueId } = dados;
      if (!TANQUES.find(t => t.id === tanqueId)) return erro(res, 400, "Tanque inválido.");
      const mapa = (await ler(CHAVE_MANUAL)) || {};
      const agora = new Date().toISOString();
      mapa[tanqueId] = {
        estagio:      "livre",
        estagioLabel: "Livre (manual)",
        estagioIcone: "✅",
        por:          sessao.usuario || sessao.login,
        em:           agora,
      };
      await gravar(CHAVE_MANUAL, mapa);
      // Auditoria
      const audit = (await ler(CHAVE_AUDIT)) || [];
      audit.unshift({ acao: "marcarLivre", tanqueId, por: sessao.usuario || sessao.login, em: agora });
      if (audit.length > 500) audit.splice(500);
      await gravar(CHAVE_AUDIT, audit);
      return res.json({ ok: true });
    }

    /* -- marcarZerado (tanque esvaziado — disponível para nova brassagem) -- */
    if (dados.acao === "marcarZerado") {
      if (!["admin", "gestor"].includes(sessao.papel))
        return erro(res, 403, "Apenas admin ou gestor.");
      const { tanqueId, snapshot, tipoFechamento } = dados;
      if (!TANQUES.find(t => t.id === tanqueId)) return erro(res, 400, "Tanque inválido.");
      // v3.20.0 — zerado com data (lote anterior zerado com atraso): usa a data informada
      const hojeZ = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
      const dataZ = /^\d{4}-\d{2}-\d{2}$/.test(String(dados.data || "")) && dados.data < hojeZ ? dados.data : null;
      const agora = dataZ ? new Date(dataZ + "T20:00:00-03:00").toISOString() : new Date().toISOString();
      const por = sessao.usuario || sessao.login;

      // Salvar snapshot do lote encerrado no histórico do tanque
      if (snapshot && snapshot.lote) {
        const hist = (await ler(CHAVE_HIST(tanqueId))) || [];
        hist.unshift({
          ...snapshot,
          tipoFechamento: tipoFechamento || "quebra",
          encerradoPor:   por,
          encerradoEm:    agora,
        });
        await gravar(CHAVE_HIST(tanqueId), hist);
      }

      const mapa = (await ler(CHAVE_MANUAL)) || {};
      mapa[tanqueId] = {
        estagio:      "livre",
        estagioLabel: "Livre (zerado)",
        estagioIcone: "✅",
        zerado:       true,   // flag: sobrepõe brassagens antigas
        por,
        em:           agora,
      };
      await gravar(CHAVE_MANUAL, mapa);
      // Auditoria
      const audit = (await ler(CHAVE_AUDIT)) || [];
      audit.unshift({
        acao:           "marcarZerado",
        tanqueId,
        lote:           snapshot?.lote || null,
        tipoFechamento: tipoFechamento || "quebra",
        totalEnvasado:  snapshot?.totalEnvasado || null,
        quebraTanque:   snapshot?.quebraTanque ?? null,
        por,
        em:             agora,
      });
      if (audit.length > 500) audit.splice(500);
      await gravar(CHAVE_AUDIT, audit);
      return res.json({ ok: true });
    }

    /* -- desfazerZerado (reverter zerado removendo override + último snapshot) -- */
    if (dados.acao === "desfazerZerado") {
      if (!["admin", "gestor"].includes(sessao.papel))
        return erro(res, 403, "Apenas admin ou gestor.");
      const { tanqueId } = dados;
      if (!TANQUES.find(t => t.id === tanqueId)) return erro(res, 400, "Tanque inválido.");

      // Remover override manual (tanque volta ao estado automático da brassagem)
      const mapa = (await ler(CHAVE_MANUAL)) || {};
      const override = mapa[tanqueId];
      if (!override || !override.zerado)
        return erro(res, 400, "Tanque não está zerado — nada a desfazer.");

      // Capturar info do zerado original antes de remover (para log)
      const zeradoPor = override.por || null;
      const zeradoEm  = override.em  || null;

      delete mapa[tanqueId];
      await gravar(CHAVE_MANUAL, mapa);

      // Remover o snapshot mais recente do histórico (o que foi gravado ao zerar)
      const hist = (await ler(CHAVE_HIST(tanqueId))) || [];
      let loteDesfeito = null;
      if (hist.length && hist[0].encerradoEm) {
        loteDesfeito = hist[0].lote || null;
        hist.shift();
        await gravar(CHAVE_HIST(tanqueId), hist);
      }

      // Auditoria — registra o desfazer com referência ao zerado original
      const agora = new Date().toISOString();
      const audit = (await ler(CHAVE_AUDIT)) || [];
      audit.unshift({
        acao:        "desfazerZerado",
        tanqueId,
        lote:        loteDesfeito,
        por:         sessao.usuario || sessao.login,
        em:          agora,
        zeradoPor,
        zeradoEm,
      });
      if (audit.length > 500) audit.splice(500);
      await gravar(CHAVE_AUDIT, audit);

      return res.json({ ok: true });
    }

    /* -- marcarMaturando (registrar início de maturação — chamado automaticamente ao adicionar 1ª linha do log de maturação) -- */
    if (dados.acao === "marcarMaturando") {
      const { tanqueId, maturacaoInicioISO: mISOInput } = dados;
      if (!TANQUES.find(t => t.id === tanqueId)) return erro(res, 400, "Tanque inválido.");
      const mapa = (await ler(CHAVE_MANUAL)) || {};
      // Preservar override de estágio existente (pronto, livre etc) se houver, só adiciona maturacaoInicioISO
      const existente = mapa[tanqueId] || {};
      // Se já tem maturacaoInicioISO, não sobrescreve (preserva o registro original)
      if (!existente.maturacaoInicioISO) {
        mapa[tanqueId] = {
          ...existente,
          maturacaoInicioISO: mISOInput || new Date().toISOString(),
          maturacaoRegistradoPor: sessao.usuario || sessao.login,
          maturacaoRegistradoEm:  new Date().toISOString(),
        };
        await gravar(CHAVE_MANUAL, mapa);
      }
      return res.json({ ok: true, maturacaoInicioISO: (mapa[tanqueId] || {}).maturacaoInicioISO });
    }

    /* -- limparMaturando (remover registro de início de maturação) -- */
    if (dados.acao === "limparMaturando") {
      // Qualquer usuário logado pode desfazer maturação (corrige bug de status incorreto)
      const { tanqueId } = dados;
      if (!TANQUES.find(t => t.id === tanqueId)) return erro(res, 400, "Tanque inválido.");
      const mapa = (await ler(CHAVE_MANUAL)) || {};
      if (mapa[tanqueId]) {
        delete mapa[tanqueId].maturacaoInicioISO;
        delete mapa[tanqueId].maturacaoRegistradoPor;
        delete mapa[tanqueId].maturacaoRegistradoEm;
        // Se não sobrou nada no override, remover completamente
        if (!mapa[tanqueId].estagio) delete mapa[tanqueId];
        await gravar(CHAVE_MANUAL, mapa);
      }
      return res.json({ ok: true });
    }

    /* -- limparManual (voltar ao automático) -- */
    if (dados.acao === "limparManual") {
      if (!["admin", "gestor"].includes(sessao.papel))
        return erro(res, 403, "Apenas admin ou gestor.");
      const { tanqueId } = dados;
      const mapa = (await ler(CHAVE_MANUAL)) || {};
      delete mapa[tanqueId];
      await gravar(CHAVE_MANUAL, mapa);
      return res.json({ ok: true });
    }

    /* -- adicionarVolume (volume extra por maior rendimento) -- */
    if (dados.acao === "adicionarVolume") {
      if (!["admin", "gestor"].includes(sessao.papel))
        return erro(res, 403, "Apenas admin ou gestor.");
      const { tanqueId, volExtra, beersalesConfirmado } = dados;
      if (!TANQUES.find(t => t.id === tanqueId)) return erro(res, 400, "Tanque inválido.");
      if (!volExtra || isNaN(parseFloat(volExtra)) || parseFloat(volExtra) <= 0)
        return erro(res, 400, "Volume inválido.");
      if (!beersalesConfirmado)
        return erro(res, 400, "Confirme que o volume foi adicionado no BeerSales.");
      const agora = new Date().toISOString();
      const por = sessao.usuario || sessao.login;
      const mapa = (await ler(CHAVE_MANUAL)) || {};
      if (!mapa[tanqueId]) mapa[tanqueId] = {};
      // acumula (pode haver mais de uma adição)
      const anterior = parseFloat(mapa[tanqueId].volExtra) || 0;
      mapa[tanqueId].volExtra = anterior + parseFloat(volExtra);
      mapa[tanqueId].volExtraLog = mapa[tanqueId].volExtraLog || [];
      mapa[tanqueId].volExtraLog.unshift({ vol: parseFloat(volExtra), por, em: agora, beersales: true });
      await gravar(CHAVE_MANUAL, mapa);
      // auditoria
      const audit = (await ler(CHAVE_AUDIT)) || [];
      audit.unshift({ acao: "adicionarVolume", tanqueId, vol: parseFloat(volExtra), por, em: agora });
      if (audit.length > 500) audit.splice(500);
      await gravar(CHAVE_AUDIT, audit);
      return res.json({ ok: true, volExtra: mapa[tanqueId].volExtra });
    }

    /* -- desfazerVolume (remove a última adição de volume extra) -- */
    if (dados.acao === "desfazerVolume") {
      if (!["admin", "gestor"].includes(sessao.papel))
        return erro(res, 403, "Apenas admin ou gestor.");
      const { tanqueId, indice } = dados; // indice = posição no volExtraLog (0 = mais recente)
      if (!TANQUES.find(t => t.id === tanqueId)) return erro(res, 400, "Tanque inválido.");
      const mapa = (await ler(CHAVE_MANUAL)) || {};
      const entrada = mapa[tanqueId];
      if (!entrada || !Array.isArray(entrada.volExtraLog) || entrada.volExtraLog.length === 0)
        return erro(res, 400, "Nenhuma adição de volume para desfazer.");
      const idx = typeof indice === "number" ? indice : 0;
      if (idx < 0 || idx >= entrada.volExtraLog.length)
        return erro(res, 400, "Índice inválido.");
      const removida = entrada.volExtraLog[idx];
      entrada.volExtraLog.splice(idx, 1);
      // recalcula volExtra somando o que resta
      entrada.volExtra = entrada.volExtraLog.reduce((acc, e) => acc + (parseFloat(e.vol) || 0), 0);
      // se zerou o log e não há outro dado relevante, limpa a chave do tanque
      if (entrada.volExtra === 0 && entrada.volExtraLog.length === 0 && !entrada.estagio && !entrada.zerado && !entrada.maturacaoInicioISO) {
        delete mapa[tanqueId];
      }
      await gravar(CHAVE_MANUAL, mapa);
      // auditoria
      const agora = new Date().toISOString();
      const por = sessao.usuario || sessao.login;
      const audit = (await ler(CHAVE_AUDIT)) || [];
      audit.unshift({ acao: "desfazerVolume", tanqueId, vol: removida.vol, volOriginalPor: removida.por, volOriginalEm: removida.em, por, em: agora });
      if (audit.length > 500) audit.splice(500);
      await gravar(CHAVE_AUDIT, audit);
      return res.json({ ok: true, volExtra: (mapa[tanqueId] || {}).volExtra || 0 });
    }

    return erro(res, 400, "Ação desconhecida.");
  }

  return erro(res, 405, "Método não permitido.");
});
