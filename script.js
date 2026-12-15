// =========================================================================
// 1. CONFIGURAÇÕES GERAIS E ESTADO GLOBAL DA APLICAÇÃO
// =========================================================================
const API_URL = 'https://script.google.com/macros/s/AKfycby-XReidU-WQrhZXZJH1E8WfXWLuCNP7r4BXfQEq4KM5aGLL_0WxwHFoLgLVEm4y2R0yA/exec';
const STORAGE_KEY = 'portal_compensa_sessao_v2';
const THEME_KEY = 'portal_compensa_tema_v1';
const SAVED_CRED_KEY = 'portal_compensa_credenciais_v1';
const BIOMETRIC_CRED_KEY = 'portal_compensa_biometria_v1';

let usuarioLogado = null;
let efetivoCache = [];
let registrosCache = [];
let modoAtual = 'COMPENSA';
let logoBase64Cache = null;

const PERFIS_APROVADORES = ['Gerente', 'Coordenador', 'Administrador'];

// =========================================================================
// 2. INICIALIZAÇÃO E GERENCIAMENTO DE TEMA
// =========================================================================
document.addEventListener('DOMContentLoaded', () => {
  aplicarTemaSalvo();
  inicializarDatasPadrao();
  configurarEventos();
  verificarSessaoAtiva();
});

function aplicarTemaSalvo() {
  const temaSalvo = localStorage.getItem(THEME_KEY) || 'dark';
  definirTema(temaSalvo);
}

function alternarTema() {
  const atual = document.documentElement.getAttribute('data-theme') || 'dark';
  const proximo = atual === 'dark' ? 'light' : 'dark';
  definirTema(proximo);
}

function definirTema(tema) {
  document.documentElement.setAttribute('data-theme', tema);
  localStorage.setItem(THEME_KEY, tema);

  const iconeSol = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>`;
  const iconeLua = `<svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;

  document.querySelectorAll('.theme-icon').forEach(el => {
    el.innerHTML = tema === 'dark' ? iconeSol : iconeLua;
  });
  document.querySelectorAll('.theme-label').forEach(el => {
    el.textContent = tema === 'dark' ? 'Tema Claro' : 'Tema Escuro';
  });
}

function inicializarDatasPadrao() {
  const hoje = obterDataHojeISO();
  const elInicio = document.getElementById('dataInicio');
  const elFim = document.getElementById('dataFim');
  const elOcorrencia = document.getElementById('dataOcorrencia');

  if (elInicio) elInicio.value = hoje;
  if (elFim) elFim.value = hoje;
  if (elOcorrencia) elOcorrencia.value = hoje;
}

function obterDataHojeISO() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

// =========================================================================
// 3. AUTENTICAÇÃO, CREDENCIAIS SALVAS E BIOMETRIA LOCAL (WEBAUTHN)
// =========================================================================
function verificarSessaoAtiva() {
  carregarCredenciaisSalvasNaTela();

  const salvo = localStorage.getItem(STORAGE_KEY);
  if (salvo) {
    try {
      usuarioLogado = JSON.parse(salvo);
      if (usuarioLogado && usuarioLogado.email) {
        entrarNoPainel();
        return;
      }
    } catch (_) {
      localStorage.removeItem(STORAGE_KEY);
    }
  }
}

function carregarCredenciaisSalvasNaTela() {
  try {
    const raw = localStorage.getItem(SAVED_CRED_KEY);
    if (!raw) return;
    const dados = JSON.parse(raw);
    if (dados.email) document.getElementById('loginEmail').value = dados.email;
    if (dados.senha) {
      document.getElementById('loginMatricula').value = atob(dados.senha);
      document.getElementById('chkSalvarSenha').checked = true;
    }

    const bio = localStorage.getItem(BIOMETRIC_CRED_KEY);
    if (bio && window.PublicKeyCredential) {
      document.getElementById('btnEntrarBiometria').classList.remove('hidden');
    }
  } catch (_) {}
}

function alternarVisibilidadeSenha() {
  const input = document.getElementById('loginMatricula');
  const icone = document.getElementById('iconeOlhoSenha');
  const mostrando = input.type === 'text';

  input.type = mostrando ? 'password' : 'text';
  icone.innerHTML = mostrando
    ? `<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle>`
    : `<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path><line x1="2" y1="2" x2="22" y2="22"></line>`;
}

async function processarLogin(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const senha = document.getElementById('loginMatricula').value.trim();
  const salvarCredenciais = document.getElementById('chkSalvarSenha').checked;

  await autenticarUsuario(email, senha, salvarCredenciais);
}

async function autenticarUsuario(email, senha, salvarCredenciais = false) {
  const btn = document.getElementById('btnEntrar');
  const erroBox = document.getElementById('loginErro');

  erroBox.classList.add('hidden');
  btn.disabled = true;
  btn.textContent = 'Validando acesso...';

  try {
    const resp = await chamarApi({ acao: 'login', email, matricula: senha });
    if (!resp.sucesso) {
      erroBox.textContent = resp.mensagem || 'E-mail ou senha inválidos.';
      erroBox.classList.remove('hidden');
      return;
    }

    usuarioLogado = resp.usuario;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(usuarioLogado));

    if (salvarCredenciais) {
      localStorage.setItem(SAVED_CRED_KEY, JSON.stringify({ email, senha: btoa(senha) }));
      await oferecerAtivacaoBiometria(email);
    } else {
      localStorage.removeItem(SAVED_CRED_KEY);
      localStorage.removeItem(BIOMETRIC_CRED_KEY);
    }

    entrarNoPainel();
  } catch (err) {
    erroBox.textContent = 'Erro ao conectar com o servidor. Verifique sua internet.';
    erroBox.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Entrar no Sistema';
  }
}

async function oferecerAtivacaoBiometria(email) {
  if (!window.PublicKeyCredential) return;
  if (localStorage.getItem(BIOMETRIC_CRED_KEY)) return;

  try {
    const disponivel = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    if (!disponivel) return;

    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userId = new TextEncoder().encode(email);

    const cred = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'Portal de Compensas Ellca' },
        user: { id: userId, name: email, displayName: email },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 30000
      }
    });

    if (cred) {
      const rawIdBase64 = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
      localStorage.setItem(BIOMETRIC_CRED_KEY, rawIdBase64);
    }
  } catch (_) {}
}

async function entrarComBiometria() {
  try {
    const credRaw = localStorage.getItem(SAVED_CRED_KEY);
    const bioId = localStorage.getItem(BIOMETRIC_CRED_KEY);
    if (!credRaw || !bioId) {
      mostrarToast('Salve seu login primeiro para usar biometria.');
      return;
    }

    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const idBytes = Uint8Array.from(atob(bioId), c => c.charCodeAt(0));

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [{ type: 'public-key', id: idBytes }],
        userVerification: 'required',
        timeout: 30000
      }
    });

    if (assertion) {
      const dados = JSON.parse(credRaw);
      await autenticarUsuario(dados.email, atob(dados.senha), true);
    }
  } catch (_) {
    mostrarToast('Validação biométrica cancelada ou não concluída.');
  }
}

function entrarNoPainel() {
  document.getElementById('telaLogin').classList.add('hidden');
  document.getElementById('telaPainel').classList.remove('hidden');

  document.getElementById('usuarioNomeTop').textContent = usuarioLogado.nome;
  document.getElementById('usuarioFuncaoTop').textContent = usuarioLogado.funcao;

  const ehAprovador = PERFIS_APROVADORES.includes(usuarioLogado.funcao);
  document.getElementById('painelTitulo').textContent = ehAprovador
    ? 'Fila Geral de Compensas & Ponto (Visão Gerencial)'
    : 'Minhas Solicitações & Registros de Ponto';

  carregarDadosIniciais();
}

function sairDoSistema() {
  localStorage.removeItem(STORAGE_KEY);
  usuarioLogado = null;
  registrosCache = [];
  document.getElementById('telaPainel').classList.add('hidden');
  document.getElementById('telaLogin').classList.remove('hidden');
  carregarCredenciaisSalvasNaTela();
}

// =========================================================================
// 4. EVENTOS DE INTERFACE, DATAS, RETROATIVIDADE E FILTROS
// =========================================================================
function configurarEventos() {
  document.getElementById('formLogin').addEventListener('submit', processarLogin);
  document.getElementById('btnSair').addEventListener('click', sairDoSistema);
  document.getElementById('btnAtualizar').addEventListener('click', () => carregarDadosIniciais(true));

  document.getElementById('formSolicitacao').addEventListener('submit', enviarSolicitacaoCompensa);
  document.getElementById('formPonto').addEventListener('submit', enviarEsquecimentoPonto);

  const elDataInicio = document.getElementById('dataInicio');
  const elDataFim = document.getElementById('dataFim');

  elDataInicio.addEventListener('change', () => {
    if (elDataFim.value < elDataInicio.value) {
      elDataFim.value = elDataInicio.value;
    }
    recalcularQtdDias();
    verificarRetroatividadeCompensa();
  });

  elDataFim.addEventListener('change', () => {
    if (elDataFim.value < elDataInicio.value) {
      mostrarToast('A Data Fim não pode ser anterior à Data Início.');
      elDataFim.value = elDataInicio.value;
    }
    recalcularQtdDias();
  });

  document.getElementById('dataOcorrencia').addEventListener('change', verificarRetroatividadePonto);

  configurarAutocomplete('buscaColab', 'colabMatricula', 'colabNome', 'listaAutocomplete', 'COMPENSA');
  configurarAutocomplete('buscaColabPonto', 'colabMatriculaPonto', 'colabNomePonto', 'listaAutocompletePonto', 'PONTO');

  document.getElementById('filtroBusca').addEventListener('input', renderizarTabela);
  document.getElementById('filtroTipo').addEventListener('change', renderizarTabela);
  document.getElementById('filtroStatus').addEventListener('change', () => {
    sincronizarPillsComSelect();
    renderizarTabela();
  });
  document.getElementById('filtroMes').addEventListener('change', renderizarTabela);

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.form-group')) {
      document.getElementById('listaAutocomplete').classList.add('hidden');
      document.getElementById('listaAutocompletePonto').classList.add('hidden');
    }
  });
}

function alternarModoFormulario(modo) {
  modoAtual = modo;
  const tabComp = document.getElementById('tabCompensa');
  const tabPonto = document.getElementById('tabPonto');
  const formComp = document.getElementById('formSolicitacao');
  const formPonto = document.getElementById('formPonto');

  if (modo === 'COMPENSA') {
    tabComp.classList.add('active');
    tabPonto.classList.remove('active');
    formComp.classList.remove('hidden');
    formPonto.classList.add('hidden');
  } else {
    tabPonto.classList.add('active');
    tabComp.classList.remove('active');
    formPonto.classList.remove('hidden');
    formComp.classList.add('hidden');
  }
}

function recalcularQtdDias() {
  const ini = document.getElementById('dataInicio').value;
  const fim = document.getElementById('dataFim').value;
  if (!ini || !fim) return;

  const d1 = new Date(ini + 'T00:00:00');
  const d2 = new Date(fim + 'T00:00:00');
  const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
  if (diff >= 1) {
    document.getElementById('qtdDias').value = diff;
  }
}

// =========================================================================
// 5. DETECÇÃO AUTOMÁTICA DE SOLICITAÇÃO RETROATIVA
// =========================================================================
function calcularDiasAtraso(dataISO) {
  if (!dataISO) return 0;
  const hojeISO = obterDataHojeISO();
  const dAlvo = new Date(dataISO + 'T00:00:00');
  const dHoje = new Date(hojeISO + 'T00:00:00');
  const diffDias = Math.round((dHoje - dAlvo) / (1000 * 60 * 60 * 24));
  return diffDias > 0 ? diffDias : 0;
}

function verificarRetroatividadeCompensa() {
  const dataInicio = document.getElementById('dataInicio').value;
  const box = document.getElementById('boxRetroativoCompensa');
  const texto = document.getElementById('textoRetroativoCompensa');
  const inputMotivo = document.getElementById('motivoRetroativoCompensa');

  const diasAtraso = calcularDiasAtraso(dataInicio);
  if (diasAtraso > 0) {
    box.classList.remove('hidden');
    texto.textContent = `Solicitação Retroativa • ${diasAtraso} dia(s) após o início da folga`;
    inputMotivo.required = true;
  } else {
    box.classList.add('hidden');
    inputMotivo.required = false;
    inputMotivo.value = '';
  }
  return diasAtraso;
}

function verificarRetroatividadePonto() {
  const dataOcorrencia = document.getElementById('dataOcorrencia').value;
  const box = document.getElementById('boxRetroativoPonto');
  const texto = document.getElementById('textoRetroativoPonto');

  const diasAtraso = calcularDiasAtraso(dataOcorrencia);
  if (diasAtraso > 0) {
    box.classList.remove('hidden');
    texto.textContent = `Ocorrência de ${diasAtraso} dia(s) atrás (lançamento posterior ao dia)`;
  } else {
    box.classList.add('hidden');
  }
  return diasAtraso;
}

function ehRegistroRetroativo(item) {
  const obs = String(item.observacao || '').toUpperCase();
  if (obs.includes('[RETROATIVA') || obs.includes('[RETROATIVO')) return true;

  const dataEvento = extrairPrimeiraDataISO(item.dataInicio);
  const dataReg = extrairPrimeiraDataISO(item.dataRegistro);
  if (dataEvento && dataReg && dataEvento < dataReg) return true;

  return false;
}

// =========================================================================
// 6. AUTOCOMPLETE E CARD DE SALDO / HISTÓRICO DO COLABORADOR
// =========================================================================
function configurarAutocomplete(idInput, idMat, idNome, idLista, contexto) {
  const input = document.getElementById(idInput);
  const hiddenMat = document.getElementById(idMat);
  const hiddenNome = document.getElementById(idNome);
  const lista = document.getElementById(idLista);

  input.addEventListener('input', () => {
    hiddenMat.value = '';
    hiddenNome.value = '';
    ocultarCardSaldo(contexto);

    const termo = normalizarTexto(input.value);
    if (termo.length < 2) {
      lista.classList.add('hidden');
      return;
    }

    const filtrados = efetivoCache
      .filter(c => normalizarTexto(c.nome).includes(termo) || String(c.matricula).includes(termo))
      .slice(0, 12);

    if (filtrados.length === 0) {
      lista.innerHTML = `<div class="autocomplete-item" style="color:var(--text-muted); cursor:default;">Nenhum colaborador encontrado</div>`;
      lista.classList.remove('hidden');
      return;
    }

    lista.innerHTML = filtrados.map(c => `
      <div class="autocomplete-item" data-mat="${escapeHtml(c.matricula)}" data-nome="${escapeHtml(c.nome)}">
        <strong>${escapeHtml(c.nome)}</strong>
        <span class="meta-sub">Matrícula: ${escapeHtml(c.matricula)} • ${escapeHtml(c.funcao || 'Colaborador')}</span>
      </div>
    `).join('');

    lista.querySelectorAll('.autocomplete-item[data-mat]').forEach(el => {
      el.addEventListener('click', () => {
        const mat = el.getAttribute('data-mat');
        const nome = el.getAttribute('data-nome');
        input.value = `${mat} - ${nome}`;
        hiddenMat.value = mat;
        hiddenNome.value = nome;
        lista.classList.add('hidden');
        atualizarCardSaldoColaborador(mat, nome, contexto);
      });
    });

    lista.classList.remove('hidden');
  });
}

function ocultarCardSaldo(contexto) {
  const cardId = contexto === 'COMPENSA' ? 'cardSaldoColab' : 'cardSaldoColabPonto';
  const card = document.getElementById(cardId);
  if (card) card.classList.add('hidden');
}

function atualizarCardSaldoColaborador(matricula, nome, contexto) {
  const sufixo = contexto === 'COMPENSA' ? '' : 'Ponto';
  const card = document.getElementById(`cardSaldoColab${sufixo}`);
  if (!card) return;

  const matStr = String(matricula).trim();
  const hist = registrosCache.filter(r => String(r.colabMatricula).trim() === matStr);

  const hoje = new Date();
  const mesAtual = hoje.getMonth();
  const anoAtual = hoje.getFullYear();

  let diasMes = 0;
  let diasAno = 0;
  let pendenciasOuPonto = 0;

  hist.forEach(item => {
    const tipo = (item.tipoRegistro || 'COMPENSA').toUpperCase();
    const statusAval = (item.statusAval || '').toLowerCase();
    const recusado = statusAval === 'não autorizado';

    const dataISO = extrairPrimeiraDataISO(item.dataInicio) || extrairPrimeiraDataISO(item.dataRegistro);
    const dt = dataISO ? new Date(dataISO + 'T00:00:00') : null;

    if (tipo === 'COMPENSA' && !recusado) {
      const qtd = parseFloat(String(item.qtdDias || '0').replace(',', '.')) || 0;
      if (dt && dt.getFullYear() === anoAtual) {
        diasAno += qtd;
        if (dt.getMonth() === mesAtual) {
          diasMes += qtd;
        }
      }
    }

    if (statusAval === 'pendente' || tipo === 'PONTO') {
      pendenciasOuPonto++;
    }
  });

  document.getElementById(`saldoColabTitulo${sufixo}`).textContent = `Histórico • Mat. ${matStr}`;
  document.getElementById(`saldoColabBadge${sufixo}`).textContent = `${hist.length} reg.`;
  document.getElementById(`saldoDiasMes${sufixo}`).textContent = formatarNumeroDias(diasMes);
  document.getElementById(`saldoDiasAno${sufixo}`).textContent = formatarNumeroDias(diasAno);
  document.getElementById(`saldoPendencias${sufixo}`).textContent = pendenciasOuPonto;

  const footEl = document.getElementById(`saldoUltimoRegistro${sufixo}`);
  if (hist.length === 0) {
    footEl.textContent = `Nenhum registro anterior encontrado para ${nome.split(' ')[0]}.`;
  } else {
    const ultimo = hist[0];
    const tipoLabel = (ultimo.tipoRegistro || 'COMPENSA') === 'PONTO' ? 'Esquec. Ponto' : `${ultimo.qtdDias} dia(s) de Compensa`;
    footEl.textContent = `Último: ${tipoLabel} em ${ultimo.dataInicio} (${ultimo.statusAval}).`;
  }

  card.classList.remove('hidden');
}

function formatarNumeroDias(valor) {
  return Number.isInteger(valor) ? String(valor) : valor.toFixed(1).replace('.', ',');
}

// =========================================================================
// 7. CARREGAMENTO DE DADOS E ENVIO DE FORMULÁRIOS
// =========================================================================
async function carregarDadosIniciais(exibirFeedback = false) {
  try {
    const [respEfetivo, respSol] = await Promise.all([
      chamarApi({ acao: 'listarEfetivo' }),
      chamarApi({ acao: 'listarSolicitacoes', email: usuarioLogado.email, funcao: usuarioLogado.funcao })
    ]);

    if (respEfetivo.sucesso) {
      efetivoCache = respEfetivo.efetivo || [];
    }

    if (respSol.sucesso) {
      registrosCache = respSol.solicitacoes || [];
      atualizarKPIs();
      renderizarTabela();
    }

    if (exibirFeedback) {
      mostrarToast('Dados atualizados com sucesso!');
    }
  } catch (err) {
    mostrarToast('Falha ao carregar registros da planilha.');
  }
}

async function enviarSolicitacaoCompensa(e) {
  e.preventDefault();

  const colabMatricula = document.getElementById('colabMatricula').value;
  const colabNome = document.getElementById('colabNome').value;
  if (!colabMatricula || !colabNome) {
    mostrarToast('Selecione um colaborador válido na lista de sugestão.');
    document.getElementById('buscaColab').focus();
    return;
  }

  const dataInicioISO = document.getElementById('dataInicio').value;
  const dataFimISO = document.getElementById('dataFim').value;
  const qtdDias = document.getElementById('qtdDias').value;
  const periodo = document.getElementById('periodo').value;
  let observacao = document.getElementById('observacao').value.trim();

  const diasAtraso = calcularDiasAtraso(dataInicioISO);
  if (diasAtraso > 0) {
    const motivoRetro = document.getElementById('motivoRetroativoCompensa').value.trim();
    if (!motivoRetro) {
      mostrarToast('Informe o motivo do lançamento retroativo antes de salvar.');
      document.getElementById('motivoRetroativoCompensa').focus();
      return;
    }
    observacao = `[RETROATIVA • ${diasAtraso} dia(s) após a folga] Motivo atraso: ${motivoRetro} | ${observacao}`;
  }

  const dataFormatada = dataInicioISO === dataFimISO
    ? formatarDataBR(dataInicioISO)
    : `${formatarDataBR(dataInicioISO)} a ${formatarDataBR(dataFimISO)}`;

  const btn = document.getElementById('btnSalvarSolicitacao');
  btn.disabled = true;
  btn.textContent = 'Registrando...';

  try {
    const resp = await chamarApi({
      acao: 'criarSolicitacao',
      solicitanteNome: usuarioLogado.nome,
      solicitanteEmail: usuarioLogado.email,
      solicitanteFuncao: usuarioLogado.funcao,
      colabMatricula,
      colabNome,
      dataInicio: dataFormatada,
      qtdDias,
      periodo,
      observacao
    });

    if (!resp.sucesso) {
      mostrarToast(resp.mensagem || 'Não foi possível registrar a compensa.');
      return;
    }

    mostrarToast(`Solicitação ${resp.id} registrada com sucesso!`);
    document.getElementById('formSolicitacao').reset();
    document.getElementById('colabMatricula').value = '';
    document.getElementById('colabNome').value = '';
    ocultarCardSaldo('COMPENSA');
    inicializarDatasPadrao();
    verificarRetroatividadeCompensa();
    await carregarDadosIniciais();
  } catch (_) {
    mostrarToast('Erro de comunicação ao salvar compensa.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Registrar Compensa';
  }
}

async function enviarEsquecimentoPonto(e) {
  e.preventDefault();

  const colabMatricula = document.getElementById('colabMatriculaPonto').value;
  const colabNome = document.getElementById('colabNomePonto').value;
  if (!colabMatricula || !colabNome) {
    mostrarToast('Selecione um colaborador válido na lista de sugestão.');
    document.getElementById('buscaColabPonto').focus();
    return;
  }

  const dataOcorrenciaISO = document.getElementById('dataOcorrencia').value;
  const horarioInformado = document.getElementById('horarioInformado').value.trim();
  const tipoMarcacao = document.getElementById('tipoMarcacao').value;
  let observacao = document.getElementById('observacaoPonto').value.trim();

  const diasAtraso = calcularDiasAtraso(dataOcorrenciaISO);
  if (diasAtraso > 0) {
    observacao = `[RETROATIVO • ${diasAtraso} dia(s) após a ocorrência] ${observacao}`;
  }

  const btn = document.getElementById('btnSalvarPonto');
  btn.disabled = true;
  btn.textContent = 'Registrando...';

  try {
    const resp = await chamarApi({
      acao: 'criarEsquecimentoPonto',
      solicitanteNome: usuarioLogado.nome,
      solicitanteEmail: usuarioLogado.email,
      solicitanteFuncao: usuarioLogado.funcao,
      colabMatricula,
      colabNome,
      dataOcorrencia: formatarDataBR(dataOcorrenciaISO),
      tipoMarcacao,
      horarioInformado,
      observacao
    });

    if (!resp.sucesso) {
      mostrarToast(resp.mensagem || 'Não foi possível registrar o esquecimento de ponto.');
      return;
    }

    mostrarToast(`Registro ${resp.id} salvo com sucesso!`);
    document.getElementById('formPonto').reset();
    document.getElementById('colabMatriculaPonto').value = '';
    document.getElementById('colabNomePonto').value = '';
    ocultarCardSaldo('PONTO');
    inicializarDatasPadrao();
    verificarRetroatividadePonto();
    await carregarDadosIniciais();
  } catch (_) {
    mostrarToast('Erro de comunicação ao registrar esquecimento de ponto.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Registrar Esquecimento de Ponto';
  }
}

// =========================================================================
// 8. AÇÕES NA FILA (AUTORIZAR, RECUSAR, E-MAIL RH E CANCELAR/EXCLUIR PENDENTE)
// =========================================================================
async function avaliarSolicitacao(id, novoStatus) {
  let obsAval = '';
  if (novoStatus === 'Não Autorizado') {
    const motivo = prompt(`Informe o motivo da recusa para a solicitação ${id}:`);
    if (motivo === null) return;
    obsAval = motivo.trim();
  }

  try {
    mostrarToast('Atualizando status...');
    const resp = await chamarApi({
      acao: 'avaliarSolicitacao',
      id,
      statusAval: novoStatus,
      avaliadoPor: `${usuarioLogado.nome} (${usuarioLogado.funcao})`,
      obsAval
    });

    if (!resp.sucesso) {
      mostrarToast(resp.mensagem || 'Erro ao avaliar registro.');
      return;
    }

    mostrarToast(`Solicitação ${id} marcada como "${novoStatus}".`);
    await carregarDadosIniciais();
  } catch (_) {
    mostrarToast('Erro ao comunicar com o servidor.');
  }
}

async function cancelarExcluirRegistro(id, tipoRegistro) {
  const confirmado = confirm(
    `Tem certeza que deseja cancelar e excluir o registro ${id}?\n\nEssa ação removerá a solicitação pendente da planilha.`
  );
  if (!confirmado) return;

  try {
    mostrarToast('Cancelando registro...');
    const resp = await chamarApi({
      acao: 'excluirSolicitacao',
      id,
      tipoRegistro,
      solicitanteEmail: usuarioLogado.email,
      solicitanteFuncao: usuarioLogado.funcao
    });

    if (!resp.sucesso) {
      mostrarToast(resp.mensagem || 'Não foi possível cancelar o registro.');
      return;
    }

    mostrarToast(`Registro ${id} cancelado e removido com sucesso.`);
    await carregarDadosIniciais();
  } catch (_) {
    mostrarToast('Erro ao tentar excluir o registro.');
  }
}

function abrirModalEmail(id) {
  const item = registrosCache.find(r => r.id === id);
  if (!item) return;

  const ehPonto = (item.tipoRegistro || 'COMPENSA') === 'PONTO';
  const ehRetro = ehRegistroRetroativo(item);
  const tagRetro = ehRetro ? ' [RETROATIVO]' : '';

  const assunto = ehPonto
    ? `Ajuste de Ponto (Esquecimento)${tagRetro} - ${item.colabNome} (Mat. ${item.colabMatricula}) [${item.id}]`
    : `Lançamento de Compensa${tagRetro} - ${item.colabNome} (Mat. ${item.colabMatricula}) [${item.id}]`;

  const corpo = ehPonto
    ? `Prezados (RH / Ponto),\n\nSolicitamos o ajuste manual no espelho de ponto referente ao esquecimento de batida abaixo:\n\n` +
      `• Protocolo: ${item.id}${ehRetro ? ' (Lançamento Retroativo)' : ''}\n` +
      `• Colaborador: ${item.colabNome} (Matrícula: ${item.colabMatricula})\n` +
      `• Data da Ocorrência: ${item.dataInicio}\n` +
      `• Marcação Esquecida: ${item.qtdDias}\n` +
      `• Horário Real Informado: ${item.periodo || 'Não informado'}\n` +
      `• Solicitante: ${item.solicitanteNome} (${item.solicitanteFuncao})\n` +
      `• Justificativa: ${item.observacao}\n\n` +
      `Atenciosamente,\n${usuarioLogado.nome}\n${usuarioLogado.funcao} - Ellca`
    : `Prezados (RH / Ponto),\n\nInformamos a autorização de folga compensatória conforme dados abaixo para registro no ponto:\n\n` +
      `• Protocolo: ${item.id}${ehRetro ? ' (Lançamento Retroativo)' : ''}\n` +
      `• Colaborador: ${item.colabNome} (Matrícula: ${item.colabMatricula})\n` +
      `• Período / Data: ${item.dataInicio} (${item.periodo})\n` +
      `• Quantidade de Dias: ${item.qtdDias} dia(s)\n` +
      `• Solicitante: ${item.solicitanteNome} (${item.solicitanteFuncao})\n` +
      `• Autorizado por: ${item.avaliadoPor || '-'}\n` +
      `• Observação: ${item.observacao}\n\n` +
      `Atenciosamente,\n${usuarioLogado.nome}\n${usuarioLogado.funcao} - Ellca`;

  document.getElementById('modalEmailTitulo').textContent = `E-mail para RH • ${item.id}`;
  document.getElementById('modalEmailAssunto').value = assunto;
  document.getElementById('modalEmailCorpo').value = corpo;

  const btnConfirmar = document.getElementById('btnConfirmarEnvioModal');
  btnConfirmar.onclick = async () => {
    await copiarTextoEmail(false);
    await marcarEmailEnviado(item.id, item.tipoRegistro || 'COMPENSA');
    fecharModalEmail();
  };

  document.getElementById('modalEmail').classList.remove('hidden');
}

function fecharModalEmail() {
  document.getElementById('modalEmail').classList.add('hidden');
}

async function copiarTextoEmail(notificar = true) {
  const assunto = document.getElementById('modalEmailAssunto').value;
  const corpo = document.getElementById('modalEmailCorpo').value;
  const completo = `Assunto: ${assunto}\n\n${corpo}`;

  try {
    await navigator.clipboard.writeText(completo);
    if (notificar) mostrarToast('Assunto e corpo copiados para a área de transferência!');
  } catch (_) {
    mostrarToast('Selecione o texto manualmente para copiar.');
  }
}

async function marcarEmailEnviado(id, tipoRegistro) {
  try {
    const resp = await chamarApi({
      acao: 'marcarEmailEnviado',
      id,
      tipoRegistro,
      enviadoPor: `${usuarioLogado.nome} (${usuarioLogado.funcao})`
    });

    if (!resp.sucesso) {
      mostrarToast(resp.mensagem || 'Erro ao marcar envio de e-mail.');
      return;
    }

    mostrarToast(`Protocolo ${id} concluído (E-mail Enviado)!`);
    await carregarDadosIniciais();
  } catch (_) {
    mostrarToast('Erro de comunicação ao atualizar status de e-mail.');
  }
}

// =========================================================================
// 9. KPIS, FILTROS RÁPIDOS (INCLUINDO MÊS/ANO) E RENDERIZAÇÃO DA TABELA
// =========================================================================
function aplicarFiltroRapido(status) {
  document.getElementById('filtroStatus').value = status;
  sincronizarPillsComSelect();
  renderizarTabela();
}

function sincronizarPillsComSelect() {
  const atual = document.getElementById('filtroStatus').value;
  document.querySelectorAll('.quick-pill').forEach(pill => {
    pill.classList.toggle('active', pill.getAttribute('data-status') === atual);
  });
}

function atualizarKPIs() {
  const ehAprovador = PERFIS_APROVADORES.includes(usuarioLogado.funcao);
  const total = registrosCache.length;
  const pendenteAval = registrosCache.filter(r => r.statusAval === 'Pendente').length;
  const aguardandoEmail = registrosCache.filter(r =>
    (r.statusAval === 'Autorizado' || r.statusAval === 'Registrado') && r.statusEmail === 'Pendente'
  ).length;
  const concluidos = registrosCache.filter(r => r.statusEmail === 'E-mail Enviado').length;

  const minhaFila = ehAprovador
    ? pendenteAval + aguardandoEmail
    : pendenteAval;

  document.getElementById('kpiTotal').textContent = total;
  document.getElementById('kpiPendenteAval').textContent = pendenteAval;
  document.getElementById('kpiAguardandoEmail').textContent = aguardandoEmail;
  document.getElementById('kpiConcluidos').textContent = concluidos;

  document.getElementById('pillCountTodos').textContent = total;
  document.getElementById('pillCountFila').textContent = minhaFila;
  document.getElementById('pillCountAval').textContent = pendenteAval;
  document.getElementById('pillCountEmail').textContent = aguardandoEmail;
}

function renderizarTabela() {
  const tbody = document.getElementById('tabelaCorpo');
  const busca = normalizarTexto(document.getElementById('filtroBusca').value);
  const filtroTipo = document.getElementById('filtroTipo').value;
  const filtroStatus = document.getElementById('filtroStatus').value;
  const filtroMes = document.getElementById('filtroMes').value;

  const ehAprovador = PERFIS_APROVADORES.includes(usuarioLogado.funcao);

  const filtrados = registrosCache.filter(item => {
    const tipo = (item.tipoRegistro || 'COMPENSA').toUpperCase();
    if (filtroTipo !== 'TODOS' && tipo !== filtroTipo) return false;

    if (filtroStatus === 'MINHA_FILA') {
      const pendenteAprov = ehAprovador && item.statusAval === 'Pendente';
      const pendenteEmail = ehAprovador && (item.statusAval === 'Autorizado' || item.statusAval === 'Registrado') && item.statusEmail === 'Pendente';
      const meuPendente = !ehAprovador && item.statusAval === 'Pendente';
      if (!pendenteAprov && !pendenteEmail && !meuPendente) return false;
    } else if (filtroStatus === 'PENDENTE_AVAL' && item.statusAval !== 'Pendente') {
      return false;
    } else if (filtroStatus === 'AGUARDANDO_EMAIL' && !((item.statusAval === 'Autorizado' || item.statusAval === 'Registrado') && item.statusEmail === 'Pendente')) {
      return false;
    } else if (filtroStatus === 'CONCLUIDO' && item.statusEmail !== 'E-mail Enviado') {
      return false;
    } else if (filtroStatus === 'RECUSADO' && item.statusAval !== 'Não Autorizado') {
      return false;
    }

    if (filtroMes) {
      const dataItemISO = extrairPrimeiraDataISO(item.dataInicio) || extrairPrimeiraDataISO(item.dataRegistro);
      if (!dataItemISO || !dataItemISO.startsWith(filtroMes)) return false;
    }

    if (busca) {
      const textoCompleto = normalizarTexto(`${item.id} ${item.colabNome} ${item.colabMatricula} ${item.solicitanteNome} ${item.observacao}`);
      if (!textoCompleto.includes(busca)) return false;
    }

    return true;
  });

  if (filtrados.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-muted); padding:26px;">Nenhum registro encontrado para os filtros aplicados.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtrados.map(item => {
    const tipo = (item.tipoRegistro || 'COMPENSA').toUpperCase();
    const ehPonto = tipo === 'PONTO';
    const ehRetro = ehRegistroRetroativo(item);

    const badgeTipo = ehPonto
      ? `<span class="badge badge-tipo-ponto">Esquec. Ponto</span>`
      : `<span class="badge badge-tipo-compensa">Compensa</span>`;

    const badgeRetro = ehRetro
      ? `<span class="badge badge-retroativo" title="Solicitação lançada após a data da ocorrência">Retroativa</span>`
      : '';

    const detalhesCol = ehPonto
      ? `<strong>${escapeHtml(item.dataInicio)}</strong><span class="meta-sub">${escapeHtml(item.qtdDias)}${item.periodo ? ' • ' + escapeHtml(item.periodo) : ''}</span>`
      : `<strong>${escapeHtml(item.dataInicio)}</strong><span class="meta-sub">${escapeHtml(item.qtdDias)} dia(s) • ${escapeHtml(item.periodo)}</span>`;

    let badgeAval = `<span class="badge badge-warning">Pendente</span>`;
    if (item.statusAval === 'Autorizado') badgeAval = `<span class="badge badge-success">Autorizado</span>`;
    else if (item.statusAval === 'Registrado') badgeAval = `<span class="badge badge-sky">Registrado</span>`;
    else if (item.statusAval === 'Não Autorizado') badgeAval = `<span class="badge badge-danger">Não Autorizado</span>`;

    const badgeEmail = item.statusEmail === 'E-mail Enviado'
      ? `<span class="badge badge-success">E-mail Enviado</span>`
      : `<span class="badge badge-neutral">Pendente</span>`;

    const botoes = [];

    if (ehAprovador && !ehPonto && item.statusAval === 'Pendente') {
      botoes.push(`<button type="button" class="btn btn-success btn-sm" onclick="avaliarSolicitacao('${escapeHtml(item.id)}', 'Autorizado')">Autorizar</button>`);
      botoes.push(`<button type="button" class="btn btn-danger btn-sm" onclick="avaliarSolicitacao('${escapeHtml(item.id)}', 'Não Autorizado')">Recusar</button>`);
    }

    if (ehAprovador && (item.statusAval === 'Autorizado' || item.statusAval === 'Registrado') && item.statusEmail === 'Pendente') {
      botoes.push(`<button type="button" class="btn btn-sky btn-sm" onclick="abrirModalEmail('${escapeHtml(item.id)}')">Preparar E-mail RH</button>`);
    }

    botoes.push(`<button type="button" class="btn btn-ghost btn-sm" onclick="abrirRelatorioIndividual('${escapeHtml(item.id)}')">Comprovante PDF</button>`);

    const ehDono = normalizarTexto(item.solicitanteEmail) === normalizarTexto(usuarioLogado.email);
    const podeExcluir = item.statusAval === 'Pendente' && item.statusEmail === 'Pendente' && (ehDono || ehAprovador);
    if (podeExcluir) {
      botoes.push(`<button type="button" class="btn btn-danger btn-sm" onclick="cancelarExcluirRegistro('${escapeHtml(item.id)}', '${escapeHtml(tipo)}')">Cancelar / Excluir</button>`);
    }

    return `
      <tr>
        <td>
          <div class="badges-col-wrap">
            ${badgeTipo}
            ${badgeRetro}
          </div>
          <span class="meta-sub" style="font-weight:700; color:var(--text-main);">${escapeHtml(item.id)}</span>
          <span class="meta-sub">${escapeHtml(item.dataRegistro)}</span>
        </td>
        <td>
          <strong>${escapeHtml(item.colabNome)}</strong>
          <span class="meta-sub">Matrícula: ${escapeHtml(item.colabMatricula)}</span>
        </td>
        <td>${detalhesCol}</td>
        <td>
          <strong>${escapeHtml(item.solicitanteNome)}</strong>
          <span class="meta-sub">${escapeHtml(item.observacao)}</span>
        </td>
        <td>
          ${badgeAval}
          ${item.avaliadoPor ? `<span class="meta-sub">${escapeHtml(item.avaliadoPor)}</span>` : ''}
          ${item.obsAval ? `<span class="meta-sub" style="color:var(--danger-text);">Motivo: ${escapeHtml(item.obsAval)}</span>` : ''}
        </td>
        <td>
          ${badgeEmail}
          ${item.dataEmail ? `<span class="meta-sub">${escapeHtml(item.dataEmail)}</span>` : ''}
        </td>
        <td>
          <div class="actions-stack">${botoes.join('')}</div>
        </td>
      </tr>
    `;
  }).join('');
}

// =========================================================================
// 10. RELATÓRIOS EXECUTIVOS PDF E COMPARTILHAMENTO (LAYOUT EXECUTIVO A4)
// =========================================================================
let registroIndividualSelecionado = null;

function abrirModalRelatorio() {
  registroIndividualSelecionado = null;
  popularFiltroSolicitantesRelatorio();

  document.getElementById('relTipo').value = document.getElementById('filtroTipo').value;
  const st = document.getElementById('filtroStatus').value;
  document.getElementById('relStatus').value = st === 'MINHA_FILA' ? 'TODOS' : st;

  const filtroMes = document.getElementById('filtroMes').value;
  if (filtroMes) {
    const [ano, mes] = filtroMes.split('-');
    const ultimoDia = new Date(Number(ano), Number(mes), 0).getDate();
    document.getElementById('relDataDe').value = `${filtroMes}-01`;
    document.getElementById('relDataAte').value = `${filtroMes}-${String(ultimoDia).padStart(2, '0')}`;
  } else {
    document.getElementById('relDataDe').value = '';
    document.getElementById('relDataAte').value = '';
  }

  document.getElementById('modalRelatorio').classList.remove('hidden');
  atualizarPreviewRelatorio();
}

function abrirRelatorioIndividual(id) {
  const item = registrosCache.find(r => r.id === id);
  if (!item) return;

  registroIndividualSelecionado = item;
  popularFiltroSolicitantesRelatorio();
  document.getElementById('relModelo').value = 'SOLICITACAO';
  document.getElementById('modalRelatorio').classList.remove('hidden');
  atualizarPreviewRelatorio();
}

function fecharModalRelatorio() {
  registroIndividualSelecionado = null;
  document.getElementById('modalRelatorio').classList.add('hidden');
}

function aoMudarModeloRelatorio() {
  if (document.getElementById('relModelo').value !== 'SOLICITACAO') {
    registroIndividualSelecionado = null;
  }
  atualizarPreviewRelatorio();
}

function popularFiltroSolicitantesRelatorio() {
  const select = document.getElementById('relSolicitante');
  const unicos = [...new Set(registrosCache.map(r => r.solicitanteNome).filter(Boolean))].sort();
  select.innerHTML = `<option value="TODOS">Todos os Solicitantes</option>` +
    unicos.map(nome => `<option value="${escapeHtml(nome)}">${escapeHtml(nome)}</option>`).join('');
}

function obterRegistrosFiltradosRelatorio() {
  if (registroIndividualSelecionado) {
    return [registroIndividualSelecionado];
  }

  const sol = document.getElementById('relSolicitante').value;
  const tipo = document.getElementById('relTipo').value;
  const status = document.getElementById('relStatus').value;
  const dataDe = document.getElementById('relDataDe').value;
  const dataAte = document.getElementById('relDataAte').value;

  return registrosCache.filter(item => {
    if (sol !== 'TODOS' && item.solicitanteNome !== sol) return false;
    const t = (item.tipoRegistro || 'COMPENSA').toUpperCase();
    if (tipo !== 'TODOS' && t !== tipo) return false;

    if (status === 'PENDENTE_AVAL' && item.statusAval !== 'Pendente') return false;
    if (status === 'AGUARDANDO_EMAIL' && !((item.statusAval === 'Autorizado' || item.statusAval === 'Registrado') && item.statusEmail === 'Pendente')) return false;
    if (status === 'CONCLUIDO' && item.statusEmail !== 'E-mail Enviado') return false;
    if (status === 'RECUSADO' && item.statusAval !== 'Não Autorizado') return false;

    if (dataDe || dataAte) {
      const iso = extrairPrimeiraDataISO(item.dataInicio) || extrairPrimeiraDataISO(item.dataRegistro);
      if (iso) {
        if (dataDe && iso < dataDe) return false;
        if (dataAte && iso > dataAte) return false;
      }
    }

    return true;
  });
}

function obterDescricaoFiltrosRelatorio() {
  if (registroIndividualSelecionado) {
    return `Comprovante Individual • Protocolo ${registroIndividualSelecionado.id}`;
  }
  const sol = document.getElementById('relSolicitante').value;
  const tipo = document.getElementById('relTipo').value;
  const status = document.getElementById('relStatus').value;
  const dataDe = document.getElementById('relDataDe').value;
  const dataAte = document.getElementById('relDataAte').value;

  const partes = [
    `Solicitante: ${sol === 'TODOS' ? 'Todos' : sol}`,
    `Tipo: ${tipo === 'TODOS' ? 'Todos' : (tipo === 'PONTO' ? 'Esquecimento Ponto' : 'Compensas')}`,
    `Status: ${status === 'TODOS' ? 'Todos' : status}`
  ];

  if (dataDe || dataAte) {
    partes.push(`Período: ${dataDe ? formatarDataBR(dataDe) : 'Início'} até ${dataAte ? formatarDataBR(dataAte) : 'Hoje'}`);
  }

  return partes.join('  |  ');
}

function atualizarPreviewRelatorio() {
  const lista = obterRegistrosFiltradosRelatorio();
  const modelo = document.getElementById('relModelo').value;
  const paper = document.getElementById('reportPaperArea');
  document.getElementById('relContadorResumo').textContent = `${lista.length} registro(s) selecionado(s)`;

  const agora = new Date().toLocaleString('pt-BR');
  const titulosModelo = {
    STATUS: 'Relatório Executivo de Status',
    SOLICITACAO: 'Comprovante de Solicitação / Registro',
    ENVIO_EMAIL: 'Relatório Consolidado para Envio ao RH'
  };

  if (lista.length === 0) {
    paper.innerHTML = `<div style="padding:36px; text-align:center; color:#64748b;">Nenhum registro encontrado para os filtros selecionados.</div>`;
    return;
  }

  // Modo comprovante individual
  if (modelo === 'SOLICITACAO' && lista.length === 1) {
    const item = lista[0];
    const ehRetro = ehRegistroRetroativo(item);
    paper.innerHTML = `
      <div class="rp-banner">
        <div class="rp-brand">
          <div class="rp-logo-box"><img src="ellca_logo.png" alt="Ellca" onerror="this.style.display='none'" /></div>
          <div class="rp-brand-text">
            <h4>${titulosModelo[modelo]}</h4>
            <span>Ellca • Controle de Compensas & Ponto</span>
          </div>
        </div>
        <div class="rp-doc-meta">
          <span class="rp-doc-badge">${escapeHtml(item.id)}</span>
          <div>Emitido em: ${agora}</div>
          <div>Por: ${escapeHtml(usuarioLogado.nome)}</div>
        </div>
      </div>

      <div class="report-doc-single">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <strong style="font-size:14px; color:#0f172a;">Dados do Lançamento</strong>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${ehRetro ? `<span class="rp-pill rp-pill-purple">SOLICITAÇÃO RETROATIVA</span>` : ''}
            <span class="rp-pill rp-pill-blue">${(item.tipoRegistro || 'COMPENSA') === 'PONTO' ? 'ESQUECIMENTO DE PONTO' : 'COMPENSA / FOLGA'}</span>
          </div>
        </div>

        <div class="report-doc-grid">
          <div class="report-doc-field"><small>Colaborador</small><div>${escapeHtml(item.colabNome)}</div></div>
          <div class="report-doc-field"><small>Matrícula</small><div>${escapeHtml(item.colabMatricula)}</div></div>
          <div class="report-doc-field"><small>Data / Período</small><div>${escapeHtml(item.dataInicio)} (${escapeHtml(item.periodo || '-')})</div></div>
          <div class="report-doc-field"><small>Quantidade / Marcação</small><div>${escapeHtml(item.qtdDias)}</div></div>
          <div class="report-doc-field"><small>Solicitante</small><div>${escapeHtml(item.solicitanteNome)} (${escapeHtml(item.solicitanteFuncao)})</div></div>
          <div class="report-doc-field"><small>Data de Registro</small><div>${escapeHtml(item.dataRegistro)}</div></div>
          <div class="report-doc-field"><small>Status Avaliação</small><div>${escapeHtml(item.statusAval)} ${item.avaliadoPor ? '• ' + escapeHtml(item.avaliadoPor) : ''}</div></div>
          <div class="report-doc-field"><small>Status E-mail RH</small><div>${escapeHtml(item.statusEmail)} ${item.dataEmail ? '• ' + escapeHtml(item.dataEmail) : ''}</div></div>
          <div class="report-doc-field report-doc-full"><small>Justificativa / Observação</small><div>${escapeHtml(item.observacao)}</div></div>
        </div>
      </div>

      <div class="rp-footer">
        <div>Documento gerado eletronicamente pelo Portal de Compensas & Ponto • Ellca.</div>
        <div class="rp-signature">
          <div class="rp-signature-line">${escapeHtml(usuarioLogado.nome)}</div>
          <div>${escapeHtml(usuarioLogado.funcao)}</div>
        </div>
      </div>
    `;
    return;
  }

  // Modo tabular consolidado
  const totalComp = lista.filter(r => (r.tipoRegistro || 'COMPENSA') === 'COMPENSA').length;
  const totalPonto = lista.filter(r => (r.tipoRegistro || 'COMPENSA') === 'PONTO').length;
  const totalRetro = lista.filter(r => ehRegistroRetroativo(r)).length;

  const linhas = lista.map(r => {
    const ehRetro = ehRegistroRetroativo(r);
    return `
      <tr>
        <td>
          <strong>${escapeHtml(r.id)}</strong>
          ${ehRetro ? '<br><span class="rp-pill rp-pill-purple">Retroativa</span>' : ''}
        </td>
        <td>
          <strong>${escapeHtml(r.colabNome)}</strong><br>
          <small>Mat. ${escapeHtml(r.colabMatricula)}</small>
        </td>
        <td>
          <strong>${escapeHtml(r.dataInicio)}</strong><br>
          <small>${escapeHtml(r.qtdDias)} • ${escapeHtml(r.periodo || '-')}</small>
        </td>
        <td>
          <strong>${escapeHtml(r.solicitanteNome)}</strong><br>
          <small style="color:#475569;">${escapeHtml(r.observacao)}</small>
        </td>
        <td>${escapeHtml(r.statusAval)}</td>
        <td>${escapeHtml(r.statusEmail)}</td>
      </tr>
    `;
  }).join('');

  paper.innerHTML = `
    <div class="rp-banner">
      <div class="rp-brand">
        <div class="rp-logo-box"><img src="ellca_logo.png" alt="Ellca" onerror="this.style.display='none'" /></div>
        <div class="rp-brand-text">
          <h4>${titulosModelo[modelo]}</h4>
          <span>Ellca • Controle Operacional de Compensas & Ponto</span>
        </div>
      </div>
      <div class="rp-doc-meta">
        <span class="rp-doc-badge">Relatório Oficial</span>
        <div>Emissão: ${agora}</div>
        <div>Usuário: ${escapeHtml(usuarioLogado.nome)}</div>
      </div>
    </div>

    <div class="rp-filter-summary">
      <span><strong>Filtros:</strong> ${escapeHtml(obterDescricaoFiltrosRelatorio())}</span>
    </div>

    <div class="rp-kpis">
      <div class="rp-kpi-item"><span>Total Listado</span><strong>${lista.length}</strong></div>
      <div class="rp-kpi-item"><span>Compensas</span><strong>${totalComp}</strong></div>
      <div class="rp-kpi-item"><span>Esquec. Ponto</span><strong>${totalPonto}</strong></div>
      <div class="rp-kpi-item"><span>Retroativos</span><strong>${totalRetro}</strong></div>
    </div>

    <div class="rp-table-wrap">
      <table class="rp-table">
        <thead>
          <tr>
            <th style="width:15%;">Protocolo</th>
            <th style="width:21%;">Colaborador</th>
            <th style="width:18%;">Período / Detalhes</th>
            <th style="width:26%;">Solicitante / Justificativa</th>
            <th style="width:10%;">Aval</th>
            <th style="width:10%;">E-mail</th>
          </tr>
        </thead>
        <tbody>${linhas}</tbody>
      </table>
    </div>

    <div class="rp-footer">
      <div>Documento gerado eletronicamente pelo Portal de Compensas & Ponto • Ellca.</div>
      <div class="rp-signature">
        <div class="rp-signature-line">${escapeHtml(usuarioLogado.nome)}</div>
        <div>${escapeHtml(usuarioLogado.funcao)}</div>
      </div>
    </div>
  `;
}

// Carrega e armazena em cache o logotipo em Base64 com suas dimensões proporcionais
async function obterLogoBase64ComCache() {
  if (logoBase64Cache !== null) return logoBase64Cache;
  try {
    const resp = await fetch('ellca_logo.png');
    if (!resp.ok) {
      logoBase64Cache = false;
      return false;
    }
    const blob = await resp.blob();
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result || '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });

    if (!dataUrl) {
      logoBase64Cache = false;
      return false;
    }

    const dims = await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth || 100, h: img.naturalHeight || 100 });
      img.onerror = () => resolve({ w: 100, h: 100 });
      img.src = dataUrl;
    });

    logoBase64Cache = { dataUrl, ...dims };
    return logoBase64Cache;
  } catch (_) {
    logoBase64Cache = false;
    return false;
  }
}

async function gerarDocumentoJsPDF() {
  const { jsPDF } = window.jspdf || {};
  if (!jsPDF) {
    window.print();
    return null;
  }

  const lista = obterRegistrosFiltradosRelatorio();
  if (lista.length === 0) {
    mostrarToast('Nenhum registro para gerar PDF.');
    return null;
  }

  const modelo = document.getElementById('relModelo').value;
  const titulosModelo = {
    STATUS: 'Relatório Executivo de Status',
    SOLICITACAO: 'Comprovante de Solicitação / Registro',
    ENVIO_EMAIL: 'Relatório Consolidado para Envio ao RH'
  };

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoInfo = await obterLogoBase64ComCache();
  const margem = 14;
  const larguraUtil = 182; // 210mm - 28mm
  const agora = new Date().toLocaleString('pt-BR');

  // Cabeçalho institucional branco moderno (idêntico ao preview)
  let y = 14;
  let textoStartX = margem;

  if (logoInfo && logoInfo.dataUrl) {
    try {
      // Caixa escura arredondada do logotipo como no preview (.rp-logo-box)
      doc.setFillColor(15, 23, 42);
      doc.roundedRect(margem, y, 16, 16, 2.5, 2.5, 'F');

      const maxDim = 12;
      const ratio = Math.min(maxDim / logoInfo.w, maxDim / logoInfo.h);
      const drawW = logoInfo.w * ratio;
      const drawH = logoInfo.h * ratio;
      const offsetX = margem + (16 - drawW) / 2;
      const offsetY = y + (16 - drawH) / 2;

      doc.addImage(logoInfo.dataUrl, 'PNG', offsetX, offsetY, drawW, drawH);
      textoStartX = margem + 20;
    } catch (_) {}
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text(titulosModelo[modelo], textoStartX, y + 6.5);

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.text('Ellca • Controle Operacional de Compensas & Ponto', textoStartX, y + 12.5);

  // Metadados à direita
  const tagDireita = (modelo === 'SOLICITACAO' && lista.length === 1) ? lista[0].id : 'RELATÓRIO OFICIAL';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(29, 78, 216);
  doc.text(tagDireita, 196, y + 5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Emissão: ${agora}`, 196, y + 10, { align: 'right' });
  doc.text(`Usuário: ${usuarioLogado.nome}`, 196, y + 14.5, { align: 'right' });

  y += 20;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.line(margem, y, 196, y);
  doc.setLineWidth(0.2);
  y += 5;

  // =======================================================================
  // MODO A: COMPROVANTE INDIVIDUAL (FICHA ESTRUTURADA 2 COLUNAS)
  // =======================================================================
  if (modelo === 'SOLICITACAO' && lista.length === 1) {
    const item = lista[0];
    const ehRetro = ehRegistroRetroativo(item);
    const tipoTexto = (item.tipoRegistro || 'COMPENSA') === 'PONTO' ? 'ESQUECIMENTO DE PONTO' : 'COMPENSA / FOLGA';

    // Cabeçalho da ficha
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margem, y, larguraUtil, 11, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('Dados do Lançamento', margem + 4, y + 7);

    const seloDireita = `${ehRetro ? '[RETROATIVA]  ' : ''}${tipoTexto}`;
    doc.setFontSize(8);
    doc.setTextColor(29, 78, 216);
    doc.text(seloDireita, 192, y + 7, { align: 'right' });
    y += 15;

    const paresCampos = [
      [
        { label: 'COLABORADOR', valor: item.colabNome },
        { label: 'MATRÍCULA', valor: item.colabMatricula }
      ],
      [
        { label: 'DATA / PERÍODO', valor: `${item.dataInicio} (${item.periodo || '-'})` },
        { label: 'QUANTIDADE / MARCAÇÃO', valor: String(item.qtdDias || '-') }
      ],
      [
        { label: 'SOLICITANTE', valor: `${item.solicitanteNome} (${item.solicitanteFuncao})` },
        { label: 'DATA DE REGISTRO', valor: item.dataRegistro }
      ],
      [
        { label: 'STATUS AVALIAÇÃO', valor: `${item.statusAval}${item.avaliadoPor ? ' • ' + item.avaliadoPor : ''}` },
        { label: 'STATUS E-MAIL RH', valor: `${item.statusEmail}${item.dataEmail ? ' • ' + item.dataEmail : ''}` }
      ]
    ];

    const colW = (larguraUtil - 4) / 2;
    paresCampos.forEach(par => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      const l1 = doc.splitTextToSize(String(par[0].valor || '-'), colW - 6);
      const l2 = doc.splitTextToSize(String(par[1].valor || '-'), colW - 6);
      const linhasMax = Math.max(l1.length, l2.length);
      const boxH = 8 + linhasMax * 4.2;

      [par[0], par[1]].forEach((campo, idx) => {
        const bx = margem + idx * (colW + 4);
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(bx, y, colW, boxH, 1.5, 1.5, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(100, 116, 139);
        doc.text(campo.label, bx + 3, y + 4.5);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.8);
        doc.setTextColor(15, 23, 42);
        doc.text(idx === 0 ? l1 : l2, bx + 3, y + 9.2);
      });

      y += boxH + 3.5;
    });

    // Campo largura total para Justificativa / Observação
    const textoObs = `${item.observacao || '-'}${item.obsAval ? ' | Motivo Recusa: ' + item.obsAval : ''}`;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    const linhasObs = doc.splitTextToSize(textoObs, larguraUtil - 6);
    const obsH = 9 + linhasObs.length * 4.3;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margem, y, larguraUtil, obsH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text('JUSTIFICATIVA / OBSERVAÇÃO', margem + 3, y + 4.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(15, 23, 42);
    doc.text(linhasObs, margem + 3, y + 9.5);
    y += obsH + 8;

  } else {
    // =====================================================================
    // MODO B: RELATÓRIO CONSOLIDADO COM TABELA AUTOTABLE (IDÊNTICA AO PREVIEW)
    // =====================================================================
    // Faixa de filtros com borda lateral azul
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const textoFiltros = doc.splitTextToSize(`Filtros: ${obterDescricaoFiltrosRelatorio()}`, larguraUtil - 8);
    const alturaFiltros = Math.max(8, textoFiltros.length * 4 + 4);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margem, y, larguraUtil, alturaFiltros, 1.5, 1.5, 'FD');
    doc.setFillColor(29, 78, 216);
    doc.rect(margem, y, 1.4, alturaFiltros, 'F');

    doc.setTextColor(51, 65, 85);
    doc.text(textoFiltros, margem + 4, y + 5.2);
    y += alturaFiltros + 4;

    // 4 cards de KPIs lado a lado
    const totalComp = lista.filter(r => (r.tipoRegistro || 'COMPENSA') === 'COMPENSA').length;
    const totalPonto = lista.filter(r => (r.tipoRegistro || 'COMPENSA') === 'PONTO').length;
    const totalRetro = lista.filter(r => ehRegistroRetroativo(r)).length;
    const kpis = [
      { label: 'TOTAL LISTADO', valor: String(lista.length) },
      { label: 'COMPENSAS', valor: String(totalComp) },
      { label: 'ESQUEC. PONTO', valor: String(totalPonto) },
      { label: 'RETROATIVOS', valor: String(totalRetro) }
    ];

    const larguraKpi = (larguraUtil - 9) / 4;
    kpis.forEach((k, i) => {
      const xKpi = margem + i * (larguraKpi + 3);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(xKpi, y, larguraKpi, 14, 1.5, 1.5, 'FD');
      doc.setFillColor(29, 78, 216);
      doc.rect(xKpi, y, larguraKpi, 1.1, 'F');

      doc.setTextColor(100, 116, 139);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.6);
      doc.text(k.label, xKpi + 3, y + 5.2);

      doc.setTextColor(15, 23, 42);
      doc.setFontSize(11.5);
      doc.text(k.valor, xKpi + 3, y + 11.5);
    });

    y += 18;

    // Tabela profissional com quebra de página automática e cabeçalho repetido
    const corpoTabela = lista.map(r => {
      const ehRetro = ehRegistroRetroativo(r);
      const colProtocolo = `${r.id}${ehRetro ? '\n[Retroativa]' : ''}`;
      const colColab = `${r.colabNome}\nMat. ${r.colabMatricula}`;
      const colPeriodo = `${r.dataInicio}\n${r.qtdDias} • ${r.periodo || '-'}`;
      const colJustificativa = `${r.solicitanteNome}\n${r.observacao || '-'}${r.obsAval ? '\nMotivo Recusa: ' + r.obsAval : ''}`;

      return [
        colProtocolo,
        colColab,
        colPeriodo,
        colJustificativa,
        r.statusAval || '-',
        r.statusEmail || '-'
      ];
    });

    if (typeof doc.autoTable === 'function') {
      doc.autoTable({
        startY: y,
        margin: { left: margem, right: margem, bottom: 26 },
        head: [['PROTOCOLO', 'COLABORADOR', 'PERÍODO / DETALHES', 'SOLICITANTE / JUSTIFICATIVA', 'AVAL', 'E-MAIL']],
        body: corpoTabela,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 7.4,
          cellPadding: 2.3,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.2,
          overflow: 'linebreak',
          valign: 'top'
        },
        headStyles: {
          fillColor: [15, 23, 42],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7.2,
          cellPadding: 2.6
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252]
        },
        columnStyles: {
          0: { cellWidth: 27, fontStyle: 'bold' },
          1: { cellWidth: 37 },
          2: { cellWidth: 33 },
          3: { cellWidth: 49 },
          4: { cellWidth: 18 },
          5: { cellWidth: 18 }
        }
      });

      y = doc.lastAutoTable.finalY + 8;
    }
  }

  // =======================================================================
  // RODAPÉ INSTITUCIONAL E LINHA DE ASSINATURA
  // =======================================================================
  if (y + 22 > 282) {
    doc.addPage();
    y = 22;
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(margem, y, 196, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(100, 116, 139);
  doc.text('Documento gerado eletronicamente pelo Portal de Compensas & Ponto • Ellca.', margem, y + 6);

  const xAssIni = 134;
  const xAssFim = 196;
  doc.setDrawColor(71, 85, 105);
  doc.line(xAssIni, y + 8, xAssFim, y + 8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 23, 42);
  doc.text(usuarioLogado.nome, (xAssIni + xAssFim) / 2, y + 12.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(100, 116, 139);
  doc.text(usuarioLogado.funcao, (xAssIni + xAssFim) / 2, y + 16.5, { align: 'center' });

  // Numeração de páginas no canto inferior direito
  const totalPaginas = doc.getNumberOfPages();
  for (let p = 1; p <= totalPaginas; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(148, 163, 184);
    doc.text(`Página ${p} de ${totalPaginas}`, 196, 290, { align: 'right' });
  }

  return doc;
}

async function baixarRelatorioPdf() {
  const btn = document.getElementById('btnBaixarPdf');
  btn.disabled = true;
  try {
    const doc = await gerarDocumentoJsPDF();
    if (doc) {
      doc.save(`Relatorio_Compensas_Ellca_${obterDataHojeISO()}.pdf`);
      mostrarToast('PDF gerado e baixado com sucesso!');
    }
  } finally {
    btn.disabled = false;
  }
}

async function compartilharPdfNativo() {
  const doc = await gerarDocumentoJsPDF();
  if (!doc) return;

  const blob = doc.output('blob');
  const arquivo = new File([blob], `Relatorio_Compensas_Ellca_${obterDataHojeISO()}.pdf`, { type: 'application/pdf' });

  if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
    try {
      await navigator.share({
        title: 'Relatório de Compensas & Ponto - Ellca',
        text: 'Segue o relatório atualizado do Portal de Compensas & Ponto.',
        files: [arquivo]
      });
      return;
    } catch (_) {}
  }

  doc.save(`Relatorio_Compensas_Ellca_${obterDataHojeISO()}.pdf`);
  mostrarToast('PDF baixado (compartilhamento direto não suportado neste navegador).');
}

function gerarTextoResumoRelatorio() {
  const lista = obterRegistrosFiltradosRelatorio();
  const linhas = lista.slice(0, 15).map(r =>
    `• ${r.id}${ehRegistroRetroativo(r) ? ' [Retroativa]' : ''}: ${r.colabNome} (${r.dataInicio}) - ${r.statusAval}`
  );
  return `*Portal de Compensas & Ponto • Ellca*\nTotal: ${lista.length} registro(s)\n\n${linhas.join('\n')}`;
}

async function copiarResumoRelatorio() {
  try {
    await navigator.clipboard.writeText(gerarTextoResumoRelatorio());
    mostrarToast('Resumo copiado para a área de transferência!');
  } catch (_) {
    mostrarToast('Não foi possível copiar o resumo.');
  }
}

function compartilharViaWhatsApp() {
  const texto = encodeURIComponent(gerarTextoResumoRelatorio());
  window.open(`https://wa.me/?text=${texto}`, '_blank', 'noopener,noreferrer');
}

function compartilharRelatorioRapido() {
  registroIndividualSelecionado = null;
  const texto = encodeURIComponent(gerarTextoResumoRelatorio());
  window.open(`https://wa.me/?text=${texto}`, '_blank', 'noopener,noreferrer');
}

// =========================================================================
// 11. COMUNICAÇÃO COM GOOGLE APPS SCRIPT E UTILITÁRIOS
// =========================================================================
async function chamarApi(payload) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  return response.json();
}

function normalizarTexto(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatarDataBR(isoDate) {
  if (!isoDate || !isoDate.includes('-')) return isoDate || '';
  const [ano, mes, dia] = isoDate.split('-');
  return `${dia}/${mes}/${ano}`;
}

function extrairPrimeiraDataISO(textoData) {
  const str = String(textoData || '').trim();
  const matchBR = str.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (matchBR) {
    return `${matchBR[3]}-${matchBR[2]}-${matchBR[1]}`;
  }
  const matchISO = str.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (matchISO) {
    return `${matchISO[1]}-${matchISO[2]}-${matchISO[3]}`;
  }
  return '';
}

let toastTimer = null;
function mostrarToast(mensagem) {
  const el = document.getElementById('toast');
  el.textContent = mensagem;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3400);
}
