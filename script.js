// ============================================================================
// 1. CONTROLE DE TEMAS (DARK EXECUTIVO & LIGHT CLEAN)
// ============================================================================

// Ícones SVG em string para alternar entre sol (quando está no escuro) e lua (quando está no claro)
const ICONE_SOL = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>';
const ICONE_LUA = '<svg viewBox="0 0 24 24"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>';

// Aplica o tema escolhido no <html> e salva a preferência no localStorage
function aplicarTema(tema) {
  const temaValido = tema === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', temaValido);
  localStorage.setItem('ellca_compensas_theme', temaValido);

  // Atualiza todos os botões de tema da tela (login e painel)
  document.querySelectorAll('.theme-icon').forEach(el => {
    el.innerHTML = temaValido === 'dark' ? ICONE_SOL : ICONE_LUA;
  });
  document.querySelectorAll('.theme-label').forEach(el => {
    el.textContent = temaValido === 'dark' ? 'Tema Claro' : 'Tema Escuro';
  });
}

// Alterna entre 'dark' e 'light'
function alternarTema() {
  const atual = document.documentElement.getAttribute('data-theme') || 'dark';
  aplicarTema(atual === 'dark' ? 'light' : 'dark');
}

// Executa já no carregamento do script para evitar "piscar" o tema errado
aplicarTema(localStorage.getItem('ellca_compensas_theme') || 'dark');


// ============================================================================
// 2. ESTADO GLOBAL E COMUNICAÇÃO COM O BACKEND (GOOGLE APPS SCRIPT)
// ============================================================================

// URL do Web App publicado no Google Apps Script
const API_URL = 'https://script.google.com/macros/s/AKfycby-XReidU-WQrhZXZJH1E8WfXWLuCNP7r4BXfQEq4KM5aGLL_0WxwHFoLgLVEm4y2R0yA/exec';

let USUARIO_ATUAL = null;       // Dados do usuário autenticado ({ nome, email, funcao })
let LISTA_EFETIVO = [];        // Lista de colaboradores carregada da planilha
let LISTA_SOLICITACOES = [];   // Lista de compensas e esquecimentos de ponto
const ACOES_EM_ANDAMENTO = new Set(); // Evita clique duplo simultâneo no mesmo ID
let REGISTRO_MODAL_ATUAL = null;      // Guarda o registro aberto no modal de e-mail
let RELATORIO_UNICO_ID = null;        // Quando preenchido, gera documento de apenas 1 linha

// Exibe uma notificação temporária no canto inferior direito
function mostrarToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add('hidden'), 3500);
}

// Remove acentos e coloca em minúsculas para facilitar buscas e comparações
function normalizarTexto(txt) {
  return String(txt || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

// Classifica o cargo do usuário em 3 níveis de permissão no sistema
function normalizarPerfil(funcao) {
  const f = normalizarTexto(funcao);
  if (f.includes('admin')) return 'ADMIN';
  if (f.includes('gerente') || f.includes('gerencia') || f.includes('coordenador') || f.includes('coordenacao')) {
    return 'APROVADOR';
  }
  return 'SOLICITANTE';
}

// Apenas Gerência, Coordenação ou Admin podem autorizar/recusar aval e gerir e-mail
function podeGerirAvalEEmail(perfil) {
  return perfil === 'APROVADOR' || perfil === 'ADMIN';
}

// Supervisores e Fiscais enxergam apenas os registros que eles mesmos lançaram
function ehRestritoSupervisorOuFiscal(funcao) {
  const f = normalizarTexto(funcao);
  return f.includes('supervisor') || f.includes('fiscal');
}

// Verifica se um registro pertence ao usuário logado (por e-mail ou nome)
function registroPertenceAoUsuario(s, usuario) {
  if (!usuario) return true;
  const emailUser = normalizarTexto(usuario.email).trim();
  const emailReg = normalizarTexto(s.solicitanteEmail).trim();
  if (emailUser && emailReg && emailUser === emailReg) return true;

  const nomeUser = normalizarTexto(usuario.nome).trim();
  const nomeReg = normalizarTexto(s.solicitanteNome).trim();
  return Boolean(nomeUser && nomeReg && nomeUser === nomeReg);
}

// Retorna os registros que o usuário atual tem permissão de visualizar
function obterRegistrosVisiveisAoUsuario() {
  if (!USUARIO_ATUAL) return LISTA_SOLICITACOES;
  if (ehRestritoSupervisorOuFiscal(USUARIO_ATUAL.funcao)) {
    return LISTA_SOLICITACOES.filter(s => registroPertenceAoUsuario(s, USUARIO_ATUAL));
  }
  return LISTA_SOLICITACOES;
}

// Função genérica para enviar ações (POST) ao Google Apps Script
// Usa 'text/plain' para evitar preflight CORS desnecessário no Apps Script
async function chamarApi(action, payload = {}) {
  const resp = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, payload })
  });
  const json = await resp.json();
  if (json.error) throw new Error(json.error);
  return json;
}


// ============================================================================
// 3. FORMULÁRIOS E INTERFACE DE LOGIN
// ============================================================================

// Alterna entre o formulário de Compensa ('COMPENSA') e Esquecimento de Ponto ('PONTO')
function alternarModoFormulario(modo) {
  const tabCompensa = document.getElementById('tabCompensa');
  const tabPonto = document.getElementById('tabPonto');
  const formCompensa = document.getElementById('formSolicitacao');
  const formPonto = document.getElementById('formPonto');

  if (modo === 'PONTO') {
    tabPonto.classList.add('active');
    tabCompensa.classList.remove('active');
    formPonto.classList.remove('hidden');
    formCompensa.classList.add('hidden');
  } else {
    tabCompensa.classList.add('active');
    tabPonto.classList.remove('active');
    formCompensa.classList.remove('hidden');
    formPonto.classList.add('hidden');
  }
}

const SVG_OLHO_ABERTO = '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle>';
const SVG_OLHO_FECHADO = '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path><line x1="2" x2="22" y1="2" y2="22"></line>';

// Alterna o campo de senha entre 'password' (oculto) e 'text' (visível)
function alternarVisibilidadeSenha() {
  const input = document.getElementById('loginMatricula');
  const icone = document.getElementById('iconeOlhoSenha');
  const btn = document.getElementById('btnVerSenha');
  const mostrando = input.type === 'text';

  input.type = mostrando ? 'password' : 'text';
  icone.innerHTML = mostrando ? SVG_OLHO_ABERTO : SVG_OLHO_FECHADO;
  btn.setAttribute('aria-label', mostrando ? 'Mostrar senha' : 'Ocultar senha');
}

// Chaves usadas no localStorage para lembrar credenciais e biometria (WebAuthn)
const STORAGE_CREDENCIAIS = 'ellca_compensas_saved_auth';
const STORAGE_BIO_ID = 'ellca_compensas_bio_cred_id';

// Preenche e-mail e senha salvos anteriormente neste dispositivo
function carregarCredenciaisSalvas() {
  try {
    const raw = localStorage.getItem(STORAGE_CREDENCIAIS);
    if (!raw) return;
    const dados = JSON.parse(raw);
    if (dados.email) document.getElementById('loginEmail').value = dados.email;
    if (dados.senha) document.getElementById('loginMatricula').value = atob(dados.senha);
    document.getElementById('chkSalvarSenha').checked = true;
  } catch (e) {
    localStorage.removeItem(STORAGE_CREDENCIAIS);
  }
}

// Salva ou remove credenciais e tenta cadastrar biometria local no dispositivo
async function salvarCredenciaisNoDispositivo(email, senha) {
  const salvar = document.getElementById('chkSalvarSenha').checked;
  if (!salvar) {
    localStorage.removeItem(STORAGE_CREDENCIAIS);
    localStorage.removeItem(STORAGE_BIO_ID);
    atualizarBotaoBiometria();
    return;
  }

  // Nota: btoa() é apenas codificação Base64 simples no navegador, não criptografia forte
  localStorage.setItem(STORAGE_CREDENCIAIS, JSON.stringify({
    email,
    senha: btoa(senha)
  }));

  if (window.PasswordCredential && navigator.credentials) {
    try {
      const cred = new PasswordCredential({
        id: email,
        password: senha,
        name: USUARIO_ATUAL ? USUARIO_ATUAL.nome : email
      });
      await navigator.credentials.store(cred);
    } catch (e) {}
  }

  await registrarBiometriaDispositivo(email);
  await atualizarBotaoBiometria();
}

// Verifica se o aparelho possui autenticador biométrico (impressão digital, Face ID, Windows Hello)
async function verificarSuporteBiometria() {
  if (!window.PublicKeyCredential || !PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) {
    return false;
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch (e) {
    return false;
  }
}

// Cria uma credencial WebAuthn vinculada ao dispositivo atual
async function registrarBiometriaDispositivo(email) {
  if (localStorage.getItem(STORAGE_BIO_ID)) return;
  if (!window.isSecureContext) return; // WebAuthn exige HTTPS ou localhost
  const suporta = await verificarSuporteBiometria();
  if (!suporta) return;

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userId = new TextEncoder().encode(email);

    const credential = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'Portal Compensas Ellca' },
        user: {
          id: userId,
          name: email,
          displayName: USUARIO_ATUAL ? USUARIO_ATUAL.nome : email
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 }
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required'
        },
        timeout: 30000
      }
    });

    if (credential && credential.rawId) {
      const bytes = new Uint8Array(credential.rawId);
      let bin = '';
      bytes.forEach(b => bin += String.fromCharCode(b));
      localStorage.setItem(STORAGE_BIO_ID, btoa(bin));
    }
  } catch (e) {}
}

// Exibe o botão de biometria apenas se houver credencial salva e suporte no aparelho
async function atualizarBotaoBiometria() {
  const btnBio = document.getElementById('btnEntrarBiometria');
  const salvo = localStorage.getItem(STORAGE_CREDENCIAIS);
  const bioId = localStorage.getItem(STORAGE_BIO_ID);
  const suporta = await verificarSuporteBiometria();

  if (salvo && bioId && suporta && window.isSecureContext) {
    btnBio.classList.remove('hidden');
  } else {
    btnBio.classList.add('hidden');
  }
}

// Solicita validação biométrica e, se aprovada, submete o formulário de login
async function entrarComBiometria() {
  const erroBox = document.getElementById('loginErro');
  const btnBio = document.getElementById('btnEntrarBiometria');
  erroBox.classList.add('hidden');

  const rawCred = localStorage.getItem(STORAGE_CREDENCIAIS);
  const rawBioId = localStorage.getItem(STORAGE_BIO_ID);
  if (!rawCred || !rawBioId) {
    erroBox.textContent = 'Faça login marcando "Salvar e-mail e senha" primeiro.';
    erroBox.classList.remove('hidden');
    return;
  }

  btnBio.disabled = true;
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const bin = atob(rawBioId);
    const idBytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) idBytes[i] = bin.charCodeAt(i);

    await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [{ type: 'public-key', id: idBytes }],
        userVerification: 'required',
        timeout: 30000
      }
    });

    const dados = JSON.parse(rawCred);
    document.getElementById('loginEmail').value = dados.email;
    document.getElementById('loginMatricula').value = atob(dados.senha);
    document.getElementById('formLogin').requestSubmit();
  } catch (err) {
    erroBox.textContent = 'Validação biométrica cancelada ou não concluída.';
    erroBox.classList.remove('hidden');
  } finally {
    btnBio.disabled = false;
  }
}

carregarCredenciaisSalvas();
atualizarBotaoBiometria();

// Envio do login
document.getElementById('formLogin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const erroBox = document.getElementById('loginErro');
  const btn = document.getElementById('btnEntrar');
  erroBox.classList.add('hidden');

  const email = document.getElementById('loginEmail').value.trim();
  const matricula = document.getElementById('loginMatricula').value.trim();

  btn.disabled = true;
  btn.textContent = 'Validando acesso...';

  try {
    const res = await chamarApi('autenticarUsuario', { email, matricula });
    USUARIO_ATUAL = res.usuario;
    LISTA_EFETIVO = res.efetivo || [];
    LISTA_SOLICITACOES = res.solicitacoes || [];

    localStorage.setItem('ellca_compensas_user', JSON.stringify(USUARIO_ATUAL));
    await salvarCredenciaisNoDispositivo(email, matricula);
    iniciarPainel();
  } catch (err) {
    erroBox.textContent = err.message || 'Falha ao autenticar.';
    erroBox.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Entrar no Sistema';
  }
});

// Troca da tela de login para o painel principal e ajusta título conforme o perfil
function iniciarPainel() {
  document.getElementById('telaLogin').classList.add('hidden');
  document.getElementById('telaPainel').classList.remove('hidden');

  document.getElementById('usuarioNomeTop').textContent = USUARIO_ATUAL.nome;
  document.getElementById('usuarioFuncaoTop').textContent = USUARIO_ATUAL.funcao;

  const perfil = normalizarPerfil(USUARIO_ATUAL.funcao);
  if (podeGerirAvalEEmail(perfil)) {
    document.getElementById('painelTitulo').textContent = 'Fila de Aval & Envio de E-mail';
  } else if (ehRestritoSupervisorOuFiscal(USUARIO_ATUAL.funcao)) {
    document.getElementById('painelTitulo').textContent = 'Minhas Solicitações (Supervisor / Fiscal)';
  } else {
    document.getElementById('painelTitulo').textContent = 'Acompanhamento de Registros';
  }

  renderizarTudo();
}

// Encerra a sessão local e volta para a tela de login
document.getElementById('btnSair').addEventListener('click', () => {
  localStorage.removeItem('ellca_compensas_user');
  USUARIO_ATUAL = null;
  document.getElementById('telaPainel').classList.add('hidden');
  document.getElementById('telaLogin').classList.remove('hidden');
});

// Recarrega efetivo e solicitações diretamente da planilha
document.getElementById('btnAtualizar').addEventListener('click', async () => {
  const btn = document.getElementById('btnAtualizar');
  btn.disabled = true;
  btn.textContent = 'Atualizando...';
  try {
    const res = await chamarApi('atualizarDadosPainel');
    LISTA_EFETIVO = res.efetivo || LISTA_EFETIVO;
    LISTA_SOLICITACOES = res.solicitacoes || [];
    renderizarTudo();
    mostrarToast('Dados atualizados com sucesso!');
  } catch (err) {
    alert(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Atualizar';
  }
});


// ============================================================================
// 4. AUTOCOMPLETE DO EFETIVO E LANÇAMENTO DE REGISTROS
// ============================================================================

// Configura busca dinâmica por nome ou matrícula em um campo de colaborador
function configurarAutocomplete(inputId, matId, nomeId, listaId) {
  const inputBusca = document.getElementById(inputId);
  const listaEl = document.getElementById(listaId);

  inputBusca.addEventListener('input', () => {
    // Limpa matrícula/nome ocultos até o usuário clicar em uma opção válida
    document.getElementById(matId).value = '';
    document.getElementById(nomeId).value = '';
    const termo = normalizarTexto(inputBusca.value.trim());

    if (!termo) {
      listaEl.classList.add('hidden');
      return;
    }

    const filtrados = LISTA_EFETIVO.filter(c =>
      normalizarTexto(c.nome).includes(termo) || String(c.matricula).includes(termo)
    ).slice(0, 20);

    if (filtrados.length === 0) {
      listaEl.innerHTML = '<div class="autocomplete-item" style="color:var(--text-muted);">Nenhum colaborador encontrado</div>';
    } else {
      listaEl.innerHTML = filtrados.map(c => `
        <div class="autocomplete-item" data-mat="${c.matricula}" data-nome="${c.nome}">
          <strong>${c.matricula}</strong> — ${c.nome}
          <span class="meta-sub">${c.funcao || ''}</span>
        </div>
      `).join('');
    }
    listaEl.classList.remove('hidden');
  });

  // Preenche os campos ao clicar em um colaborador da lista
  listaEl.addEventListener('click', (e) => {
    const item = e.target.closest('.autocomplete-item');
    if (!item || !item.dataset.mat) return;
    document.getElementById(matId).value = item.dataset.mat;
    document.getElementById(nomeId).value = item.dataset.nome;
    inputBusca.value = `${item.dataset.mat} - ${item.dataset.nome}`;
    listaEl.classList.add('hidden');
  });

  // Fecha a lista suspensa ao clicar fora dela
  document.addEventListener('click', (e) => {
    if (!inputBusca.contains(e.target) && !listaEl.contains(e.target)) {
      listaEl.classList.add('hidden');
    }
  });
}

configurarAutocomplete('buscaColab', 'colabMatricula', 'colabNome', 'listaAutocomplete');
configurarAutocomplete('buscaColabPonto', 'colabMatriculaPonto', 'colabNomePonto', 'listaAutocompletePonto');

// Calcula automaticamente a quantidade de dias corridos entre Data Início e Data Fim
function atualizarQtdDias() {
  const ini = document.getElementById('dataInicio').value;
  const fim = document.getElementById('dataFim').value;
  if (ini && fim) {
    const d1 = new Date(ini + 'T00:00:00');
    const d2 = new Date(fim + 'T00:00:00');
    if (d2 >= d1) {
      const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
      document.getElementById('qtdDias').value = diff;
    }
  }
}

document.getElementById('dataInicio').addEventListener('change', () => {
  if (!document.getElementById('dataFim').value) {
    document.getElementById('dataFim').value = document.getElementById('dataInicio').value;
  }
  atualizarQtdDias();
});
document.getElementById('dataFim').addEventListener('change', atualizarQtdDias);

// Envio do formulário de Compensa
document.getElementById('formSolicitacao').addEventListener('submit', async (e) => {
  e.preventDefault();
  const mat = document.getElementById('colabMatricula').value;
  const nome = document.getElementById('colabNome').value;

  if (!mat || !nome) {
    alert('Selecione um colaborador válido na lista.');
    return;
  }

  const btn = document.getElementById('btnSalvarSolicitacao');
  btn.disabled = true;
  btn.textContent = 'Registrando...';

  try {
    const payload = {
      solicitanteNome: USUARIO_ATUAL.nome,
      solicitanteEmail: USUARIO_ATUAL.email,
      solicitanteFuncao: USUARIO_ATUAL.funcao,
      colabMatricula: mat,
      colabNome: nome,
      dataInicio: document.getElementById('dataInicio').value,
      dataFim: document.getElementById('dataFim').value,
      qtdDias: document.getElementById('qtdDias').value,
      periodo: document.getElementById('periodo').value,
      observacao: document.getElementById('observacao').value.trim()
    };

    const res = await chamarApi('criarSolicitacao', payload);
    LISTA_SOLICITACOES = res.solicitacoes || [];
    document.getElementById('formSolicitacao').reset();
    document.getElementById('colabMatricula').value = '';
    document.getElementById('colabNome').value = '';
    renderizarTudo();
    mostrarToast(res.mensagem || 'Compensa registrada com sucesso!');
  } catch (err) {
    alert(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Registrar Compensa';
  }
});

// Envio do formulário de Esquecimento de Ponto
document.getElementById('formPonto').addEventListener('submit', async (e) => {
  e.preventDefault();
  const mat = document.getElementById('colabMatriculaPonto').value;
  const nome = document.getElementById('colabNomePonto').value;

  if (!mat || !nome) {
    alert('Selecione um colaborador válido na lista.');
    return;
  }

  const btn = document.getElementById('btnSalvarPonto');
  btn.disabled = true;
  btn.textContent = 'Registrando...';

  try {
    const payload = {
      solicitanteNome: USUARIO_ATUAL.nome,
      solicitanteEmail: USUARIO_ATUAL.email,
      solicitanteFuncao: USUARIO_ATUAL.funcao,
      colabMatricula: mat,
      colabNome: nome,
      dataOcorrencia: document.getElementById('dataOcorrencia').value,
      tipoMarcacao: document.getElementById('tipoMarcacao').value,
      horarioInformado: document.getElementById('horarioInformado').value,
      observacao: document.getElementById('observacaoPonto').value.trim()
    };

    const res = await chamarApi('criarEsquecimentoPonto', payload);
    LISTA_SOLICITACOES = res.solicitacoes || [];
    document.getElementById('formPonto').reset();
    document.getElementById('colabMatriculaPonto').value = '';
    document.getElementById('colabNomePonto').value = '';
    renderizarTudo();
    mostrarToast(res.mensagem || 'Esquecimento de ponto registrado!');
  } catch (err) {
    alert(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Registrar Esquecimento de Ponto';
  }
});


// ============================================================================
// 5. KPIS, FILTROS, TABELA E AÇÕES DE AVAL / E-MAIL
// ============================================================================

// Esquecimento de ponto dispensa aval e já vai direto para envio de e-mail;
// Compensa precisa estar 'Autorizado' antes de ir para e-mail.
function prontosParaEnvioEmail(s) {
  if (s.statusEmail === 'E-mail Enviado' || s.statusEmail === 'Encerrado') return false;
  if (s.tipoRegistro === 'PONTO') return true;
  return s.statusAval === 'Autorizado';
}

// Indica se o registro exige alguma decisão/ação do perfil atual
function exigeAcaoDoPerfil(s, perfil) {
  if (!podeGerirAvalEEmail(perfil)) return false;
  if (s.tipoRegistro === 'COMPENSA' && s.statusAval === 'Pendente') return true;
  if (prontosParaEnvioEmail(s)) return true;
  return false;
}

// Escapa caracteres especiais para evitar HTML injection ao montar templates
function escapeHtml(txt) {
  return String(txt || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Atualiza KPIs superiores, contadores dos pills rápidos e redesenha a tabela
function renderizarTudo() {
  const baseRegistros = obterRegistrosVisiveisAoUsuario();
  const total = baseRegistros.length;
  const pendenteAval = baseRegistros.filter(s => s.tipoRegistro === 'COMPENSA' && s.statusAval === 'Pendente').length;
  const aguardandoEmail = baseRegistros.filter(s => prontosParaEnvioEmail(s)).length;
  const concluidos = baseRegistros.filter(s => s.statusEmail === 'E-mail Enviado').length;

  const perfil = USUARIO_ATUAL ? normalizarPerfil(USUARIO_ATUAL.funcao) : 'SOLICITANTE';
  const minhaFilaCount = baseRegistros.filter(s => exigeAcaoDoPerfil(s, perfil)).length;

  document.getElementById('kpiTotal').textContent = total;
  document.getElementById('kpiPendenteAval').textContent = pendenteAval;
  document.getElementById('kpiAguardandoEmail').textContent = aguardandoEmail;
  document.getElementById('kpiConcluidos').textContent = concluidos;

  const cTodos = document.getElementById('pillCountTodos');
  const cFila = document.getElementById('pillCountFila');
  const cAval = document.getElementById('pillCountAval');
  const cEmail = document.getElementById('pillCountEmail');
  if (cTodos) cTodos.textContent = total;
  if (cFila) cFila.textContent = minhaFilaCount;
  if (cAval) cAval.textContent = pendenteAval;
  if (cEmail) cEmail.textContent = aguardandoEmail;

  sincronizarPillsFiltro();
  renderizarTabela();
}

function sincronizarPillsFiltro() {
  const atual = document.getElementById('filtroStatus').value;
  document.querySelectorAll('#quickFilterPills .quick-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.status === atual);
  });
}

function aplicarFiltroRapido(status) {
  document.getElementById('filtroStatus').value = status;
  sincronizarPillsFiltro();
  renderizarTabela();
}

function limparFiltrosTabela() {
  document.getElementById('filtroBusca').value = '';
  document.getElementById('filtroTipo').value = 'TODOS';
  document.getElementById('filtroStatus').value = 'TODOS';
  sincronizarPillsFiltro();
  renderizarTabela();
}

// Renderiza as linhas da tabela de acompanhamento com base nos filtros ativos
function renderizarTabela() {
  const tbody = document.getElementById('tabelaCorpo');
  const perfil = normalizarPerfil(USUARIO_ATUAL.funcao);
  const termo = normalizarTexto(document.getElementById('filtroBusca').value.trim());
  const filtroTipo = document.getElementById('filtroTipo').value;
  const filtroStatus = document.getElementById('filtroStatus').value;
  const baseRegistros = obterRegistrosVisiveisAoUsuario();

  const filtrados = baseRegistros.filter(s => {
    if (filtroTipo !== 'TODOS' && s.tipoRegistro !== filtroTipo) return false;

    if (termo) {
      const alvo = normalizarTexto(`${s.id} ${s.colabMatricula} ${s.colabNome} ${s.solicitanteNome} ${s.observacao} ${s.tipoMarcacao}`);
      if (!alvo.includes(termo)) return false;
    }

    if (filtroStatus === 'MINHA_FILA') return exigeAcaoDoPerfil(s, perfil);
    if (filtroStatus === 'PENDENTE_AVAL') return s.tipoRegistro === 'COMPENSA' && s.statusAval === 'Pendente';
    if (filtroStatus === 'AGUARDANDO_EMAIL') return prontosParaEnvioEmail(s);
    if (filtroStatus === 'CONCLUIDO') return s.statusEmail === 'E-mail Enviado';
    if (filtroStatus === 'RECUSADO') return s.statusAval === 'Não Autorizado';
    return true;
  });

  if (filtrados.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center; color:var(--text-muted); padding:28px 16px;">
          <div style="font-weight:700; color:var(--text-secondary); margin-bottom:6px;">Nenhum registro encontrado para os filtros atuais</div>
          <button type="button" class="btn btn-ghost btn-sm" onclick="limparFiltrosTabela()">Limpar filtros</button>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = filtrados.map(s => {
    const ehPonto = s.tipoRegistro === 'PONTO';

    const badgeTipo = ehPonto
      ? '<span class="badge badge-tipo-ponto">Esquec. Ponto</span>'
      : '<span class="badge badge-tipo-compensa">Compensa</span>';

    const detalheData = ehPonto
      ? `<strong>${escapeHtml(s.dataInicio)}</strong><span class="meta-sub">${escapeHtml(s.tipoMarcacao)}${s.horarioInformado ? ' • ' + escapeHtml(s.horarioInformado) : ''}</span>`
      : `<strong>${s.dataInicio === s.dataFim ? escapeHtml(s.dataInicio) : escapeHtml(s.dataInicio) + ' a ' + escapeHtml(s.dataFim)}</strong><span class="meta-sub">${s.qtdDias} dia(s) • ${escapeHtml(s.periodo)}</span>`;

    let badgeAval = '<span class="badge badge-warning">Pendente</span>';
    if (ehPonto || s.statusAval === 'Dispensado') {
      badgeAval = '<span class="badge badge-neutral">Dispensado</span>';
    } else if (s.statusAval === 'Autorizado') {
      badgeAval = '<span class="badge badge-success">Autorizado</span>';
    } else if (s.statusAval === 'Não Autorizado') {
      badgeAval = '<span class="badge badge-danger">Não Autorizado</span>';
    }

    let badgeEmail = '<span class="badge badge-neutral">Aguardando Aval</span>';
    if (s.statusEmail === 'E-mail Enviado') {
      badgeEmail = '<span class="badge badge-sky">E-mail Enviado</span>';
    } else if (s.statusEmail === 'Encerrado' || s.statusAval === 'Não Autorizado') {
      badgeEmail = '<span class="badge badge-neutral">Encerrado</span>';
    } else if (prontosParaEnvioEmail(s)) {
      badgeEmail = '<span class="badge badge-warning">Pronto p/ E-mail</span>';
    }

    const emAndamento = ACOES_EM_ANDAMENTO.has(s.id);
    const disabledAttr = emAndamento ? 'disabled' : '';
    const idSafe = escapeHtml(s.id);
    let botoes = '';

    // Botões de Autorizar / Recusar apenas para Compensas pendentes e perfis gestores
    if (podeGerirAvalEEmail(perfil) && !ehPonto && s.statusAval === 'Pendente') {
      botoes += `
        <button type="button" class="btn btn-success btn-sm" ${disabledAttr} onclick="decidirAval('${idSafe}', 'Autorizado')">${emAndamento ? 'Salvando...' : 'Autorizar'}</button>
        <button type="button" class="btn btn-danger btn-sm" ${disabledAttr} onclick="decidirAval('${idSafe}', 'Não Autorizado')">Recusar</button>
      `;
    }

    // Botões de E-mail apenas quando o registro está pronto para envio ao RH
    if (podeGerirAvalEEmail(perfil) && prontosParaEnvioEmail(s)) {
      botoes += `
        <button type="button" class="btn btn-ghost btn-sm" ${disabledAttr} onclick="abrirModalEmail('${idSafe}')">Gerar Texto E-mail</button>
        <button type="button" class="btn btn-sky btn-sm" ${disabledAttr} onclick="confirmarEmailEnviado('${idSafe}')">${emAndamento ? 'Enviando...' : 'Marcar E-mail Enviado'}</button>
      `;
    }

    // Comprovante individual em formato de documento
    botoes += `
      <button type="button" class="btn btn-report btn-sm" ${disabledAttr} onclick="abrirRelatorioLinha('${idSafe}')">Relatório (Doc)</button>
    `;

    return `
      <tr>
        <td>
          ${badgeTipo}
          <strong style="display:block; margin-top:4px;">${idSafe}</strong>
          <span class="meta-sub">${escapeHtml(s.dataRegistro)}</span>
        </td>
        <td>
          <strong>${escapeHtml(s.colabNome)}</strong>
          <span class="meta-sub">Mat: ${escapeHtml(s.colabMatricula)}</span>
        </td>
        <td>${detalheData}</td>
        <td>
          <strong>${escapeHtml(s.solicitanteNome)}</strong>
          <span class="meta-sub">${escapeHtml(s.observacao)}</span>
        </td>
        <td>
          ${badgeAval}
          ${s.avaliadoPor ? `<span class="meta-sub">${escapeHtml(s.avaliadoPor)}<br>${escapeHtml(s.dataAval)}</span>` : ''}
          ${s.obsAval ? `<span class="meta-sub">Obs: ${escapeHtml(s.obsAval)}</span>` : ''}
        </td>
        <td>
          ${badgeEmail}
          ${s.enviadoPor ? `<span class="meta-sub">${escapeHtml(s.enviadoPor)}<br>${escapeHtml(s.dataEmail)}</span>` : ''}
        </td>
        <td><div class="actions-stack">${botoes}</div></td>
      </tr>
    `;
  }).join('');
}

document.getElementById('filtroBusca').addEventListener('input', renderizarTabela);
document.getElementById('filtroTipo').addEventListener('change', renderizarTabela);
document.getElementById('filtroStatus').addEventListener('change', () => {
  sincronizarPillsFiltro();
  renderizarTabela();
});

// Monta assunto e corpo padronizados para envio de e-mail ao RH
function abrirModalEmail(id) {
  if (!podeGerirAvalEEmail(normalizarPerfil(USUARIO_ATUAL && USUARIO_ATUAL.funcao))) {
    alert('Apenas Gerência, Coordenação ou Administrador podem gerenciar o envio de e-mail.');
    return;
  }

  const reg = LISTA_SOLICITACOES.find(item => item.id === id);
  if (!reg) return;
  REGISTRO_MODAL_ATUAL = reg;

  let assunto = '';
  let corpo = '';

  if (reg.tipoRegistro === 'PONTO') {
    assunto = `[Ponto] Esquecimento de Marcação - ${reg.colabNome} (Mat. ${reg.colabMatricula}) - ${reg.dataInicio}`;
    corpo =
`Olá, equipe de RH / Ponto,

Informamos o esquecimento de marcação de ponto conforme dados abaixo para regularização no sistema:

• Protocolo: ${reg.id}
• Colaborador: ${reg.colabNome}
• Matrícula: ${reg.colabMatricula}
• Data da Ocorrência: ${reg.dataInicio}
• Marcação Esquecida: ${reg.tipoMarcacao}${reg.horarioInformado ? '\n• Horário Informado: ' + reg.horarioInformado : ''}
• Motivo / Justificativa: ${reg.observacao}
• Informado por: ${reg.solicitanteNome} (${reg.solicitanteFuncao})

Atenciosamente,
${USUARIO_ATUAL.nome} (${USUARIO_ATUAL.funcao})`;
  } else {
    const periodoData = reg.dataInicio === reg.dataFim ? reg.dataInicio : `${reg.dataInicio} a ${reg.dataFim}`;
    assunto = `[Compensa] Folga Compensatória Autorizada - ${reg.colabNome} (Mat. ${reg.colabMatricula})`;
    corpo =
`Olá, equipe de RH / Ponto,

Encaminhamos solicitação de folga compensatória devidamente autorizada:

• Protocolo: ${reg.id}
• Colaborador: ${reg.colabNome}
• Matrícula: ${reg.colabMatricula}
• Data(s): ${periodoData} (${reg.qtdDias} dia(s) - ${reg.periodo})
• Justificativa: ${reg.observacao}
• Solicitante: ${reg.solicitanteNome} (${reg.solicitanteFuncao})
• Autorizado por: ${reg.avaliadoPor}

Atenciosamente,
${USUARIO_ATUAL.nome} (${USUARIO_ATUAL.funcao})`;
  }

  document.getElementById('modalEmailTitulo').textContent = `Texto Pronto para E-mail (${reg.id})`;
  document.getElementById('modalEmailAssunto').value = assunto;
  document.getElementById('modalEmailCorpo').value = corpo;
  document.getElementById('modalEmail').classList.remove('hidden');
}

function fecharModalEmail() {
  document.getElementById('modalEmail').classList.add('hidden');
  REGISTRO_MODAL_ATUAL = null;
}

async function copiarTextoEmail() {
  const assunto = document.getElementById('modalEmailAssunto').value;
  const corpo = document.getElementById('modalEmailCorpo').value;
  const textoCompleto = `Assunto: ${assunto}\n\n${corpo}`;
  try {
    await navigator.clipboard.writeText(textoCompleto);
    mostrarToast('Assunto e corpo do e-mail copiados!');
  } catch (err) {
    alert('Não foi possível copiar automaticamente. Selecione e copie o texto manualmente.');
  }
}

document.getElementById('btnConfirmarEnvioModal').addEventListener('click', async () => {
  if (!REGISTRO_MODAL_ATUAL) return;
  const id = REGISTRO_MODAL_ATUAL.id;
  await copiarTextoEmail();
  fecharModalEmail();
  await confirmarEmailEnviado(id, true);
});

// Registra autorização ou recusa da compensa na planilha
async function decidirAval(id, decisao) {
  if (!podeGerirAvalEEmail(normalizarPerfil(USUARIO_ATUAL && USUARIO_ATUAL.funcao))) {
    alert('Apenas Gerência, Coordenação ou Administrador podem autorizar ou recusar solicitações.');
    return;
  }
  if (ACOES_EM_ANDAMENTO.has(id)) return;
  const obsAval = prompt(`Observação do aval (${decisao}) — opcional:`, '') ?? null;
  if (obsAval === null) return;

  ACOES_EM_ANDAMENTO.add(id);
  renderizarTabela();

  try {
    const res = await chamarApi('registrarAval', {
      id,
      decisao,
      obsAval: obsAval.trim(),
      avaliadorNome: USUARIO_ATUAL.nome,
      avaliadorFuncao: USUARIO_ATUAL.funcao
    });
    LISTA_SOLICITACOES = res.solicitacoes || [];
    renderizarTudo();
    mostrarToast(res.mensagem || 'Aval registrado!');
  } catch (err) {
    alert(err.message);
  } finally {
    ACOES_EM_ANDAMENTO.delete(id);
    renderizarTabela();
  }
}

// Marca o registro como 'E-mail Enviado' na planilha
async function confirmarEmailEnviado(id, pularConfirmacao = false) {
  if (!podeGerirAvalEEmail(normalizarPerfil(USUARIO_ATUAL && USUARIO_ATUAL.funcao))) {
    alert('Apenas Gerência, Coordenação ou Administrador podem marcar o e-mail como enviado.');
    return;
  }
  if (ACOES_EM_ANDAMENTO.has(id)) return;
  if (!pularConfirmacao && !confirm(`Confirmar que o e-mail do registro ${id} já foi enviado?`)) return;

  ACOES_EM_ANDAMENTO.add(id);
  renderizarTabela();

  try {
    const res = await chamarApi('marcarEmailEnviado', {
      id,
      adminNome: USUARIO_ATUAL.nome,
      adminFuncao: USUARIO_ATUAL.funcao
    });
    LISTA_SOLICITACOES = res.solicitacoes || [];
    renderizarTudo();
    mostrarToast(res.mensagem || 'E-mail marcado como enviado!');
  } catch (err) {
    alert(err.message);
  } finally {
    ACOES_EM_ANDAMENTO.delete(id);
    renderizarTabela();
  }
}


// ============================================================================
// 6. RELATÓRIO PDF, COMPARTILHAMENTO E CORREÇÃO DA ASSINATURA
// ============================================================================

// Converte datas em formato DD/MM/YYYY ou YYYY-MM-DD para objeto Date
function parseDataBrOuIso(str) {
  if (!str) return null;
  const s = String(str).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return new Date(s.slice(0, 10) + 'T00:00:00');
  }
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) {
    return new Date(`${m[3]}-${m[2]}-${m[1]}T00:00:00`);
  }
  return null;
}

// Preenche o seletor de solicitantes no modal de relatório sem duplicar nomes
function popularFiltroSolicitantesRelatorio() {
  const sel = document.getElementById('relSolicitante');
  if (!sel) return;
  const valorAnterior = sel.value;
  const baseRegistros = obterRegistrosVisiveisAoUsuario();
  const nomes = Array.from(new Set(
    baseRegistros.map(s => (s.solicitanteNome || '').trim()).filter(Boolean)
  )).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  sel.innerHTML = '<option value="TODOS">Todos os Solicitantes</option>' +
    nomes.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');

  if (valorAnterior && Array.from(sel.options).some(o => o.value === valorAnterior)) {
    sel.value = valorAnterior;
  } else if (USUARIO_ATUAL && nomes.includes(USUARIO_ATUAL.nome)) {
    sel.value = 'TODOS';
  }
}

// Ajusta filtros sugeridos ao trocar o modelo do relatório
function aoMudarModeloRelatorio() {
  const modelo = document.getElementById('relModelo').value;
  const selStatus = document.getElementById('relStatus');
  const selTipo = document.getElementById('relTipo');
  const selSolic = document.getElementById('relSolicitante');

  if (modelo === 'SOLICITACAO') {
    selTipo.value = 'COMPENSA';
    if (USUARIO_ATUAL && Array.from(selSolic.options).some(o => o.value === USUARIO_ATUAL.nome)) {
      selSolic.value = USUARIO_ATUAL.nome;
    }
  } else if (modelo === 'ENVIO_EMAIL') {
    selStatus.value = 'AGUARDANDO_EMAIL';
  }
  atualizarPreviewRelatorio();
}

// Filtra os registros que entram no relatório atual
function obterRegistrosRelatorio() {
  const baseRegistros = obterRegistrosVisiveisAoUsuario();

  if (RELATORIO_UNICO_ID) {
    return baseRegistros.filter(s => s.id === RELATORIO_UNICO_ID);
  }

  const modelo = document.getElementById('relModelo') ? document.getElementById('relModelo').value : 'STATUS';
  const solicitanteFiltro = document.getElementById('relSolicitante') ? document.getElementById('relSolicitante').value : 'TODOS';
  const tipo = document.getElementById('relTipo').value;
  const status = document.getElementById('relStatus').value;
  const deVal = document.getElementById('relDataDe').value;
  const ateVal = document.getElementById('relDataAte').value;
  const termo = normalizarTexto(document.getElementById('filtroBusca').value.trim());

  const dtDe = deVal ? new Date(deVal + 'T00:00:00') : null;
  const dtAte = ateVal ? new Date(ateVal + 'T23:59:59') : null;

  return baseRegistros.filter(s => {
    if (modelo === 'ENVIO_EMAIL' && status === 'TODOS' && !prontosParaEnvioEmail(s)) return false;
    if (solicitanteFiltro !== 'TODOS' && (s.solicitanteNome || '').trim() !== solicitanteFiltro) return false;
    if (tipo !== 'TODOS' && s.tipoRegistro !== tipo) return false;

    if (status === 'PENDENTE_AVAL' && !(s.tipoRegistro === 'COMPENSA' && s.statusAval === 'Pendente')) return false;
    if (status === 'AGUARDANDO_EMAIL' && !prontosParaEnvioEmail(s)) return false;
    if (status === 'CONCLUIDO' && s.statusEmail !== 'E-mail Enviado') return false;
    if (status === 'RECUSADO' && s.statusAval !== 'Não Autorizado') return false;

    if (termo) {
      const alvo = normalizarTexto(`${s.id} ${s.colabMatricula} ${s.colabNome} ${s.solicitanteNome} ${s.observacao} ${s.tipoMarcacao}`);
      if (!alvo.includes(termo)) return false;
    }

    if (dtDe || dtAte) {
      const dtRef = parseDataBrOuIso(s.dataInicio) || parseDataBrOuIso(s.dataRegistro);
      if (dtRef) {
        if (dtDe && dtRef < dtDe) return false;
        if (dtAte && dtRef > dtAte) return false;
      }
    }

    return true;
  });
}

// Abre o modal de relatório geral sincronizado com os filtros da tabela
function abrirModalRelatorio() {
  RELATORIO_UNICO_ID = null;
  document.querySelector('.report-config-bar').classList.remove('hidden');
  popularFiltroSolicitantesRelatorio();
  document.getElementById('relTipo').value = document.getElementById('filtroTipo').value || 'TODOS';
  const stAtual = document.getElementById('filtroStatus').value;
  document.getElementById('relStatus').value = (stAtual === 'MINHA_FILA') ? 'TODOS' : (stAtual || 'TODOS');

  atualizarPreviewRelatorio();
  document.getElementById('modalRelatorio').classList.remove('hidden');
}

// Abre o relatório em formato de ficha/comprovante para um único registro
function abrirRelatorioLinha(id) {
  const reg = LISTA_SOLICITACOES.find(s => s.id === id);
  if (!reg) return;
  RELATORIO_UNICO_ID = reg.id;
  document.querySelector('.report-config-bar').classList.add('hidden');
  atualizarPreviewRelatorio();
  document.getElementById('modalRelatorio').classList.remove('hidden');
}

function fecharModalRelatorio() {
  RELATORIO_UNICO_ID = null;
  document.querySelector('.report-config-bar').classList.remove('hidden');
  document.getElementById('modalRelatorio').classList.add('hidden');
}

// Monta o HTML da folha de relatório (tanto documento individual quanto tabela consolidada)
function atualizarPreviewRelatorio() {
  const lista = obterRegistrosRelatorio();
  const modelo = document.getElementById('relModelo') ? document.getElementById('relModelo').value : 'STATUS';
  const solicitanteLabel = document.getElementById('relSolicitante') ? document.getElementById('relSolicitante').selectedOptions[0].textContent : 'Todos';
  const agora = new Date();
  const dataEmissao = agora.toLocaleDateString('pt-BR') + ' às ' + agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const totReg = lista.length;
  const totComp = lista.filter(s => s.tipoRegistro === 'COMPENSA').length;
  const totPonto = lista.filter(s => s.tipoRegistro === 'PONTO').length;
  const totDias = lista
    .filter(s => s.tipoRegistro === 'COMPENSA' && s.statusAval !== 'Não Autorizado')
    .reduce((acc, s) => acc + (parseFloat(String(s.qtdDias).replace(',', '.')) || 0), 0);

  const tituloModelo = modelo === 'SOLICITACAO'
    ? 'Comprovante de Solicitação de Compensa / Registro'
    : (modelo === 'ENVIO_EMAIL'
      ? 'Relatório para Envio de E-mail ao RH / Ponto'
      : 'Relatório de Status — Compensas & Ponto');

  const badgeModelo = modelo === 'SOLICITACAO'
    ? 'Comprovante do Solicitante'
    : (modelo === 'ENVIO_EMAIL' ? 'Fila de Envio de E-mail' : 'Status Operacional');

  const tipoLabel = document.getElementById('relTipo').selectedOptions[0].textContent;
  const statusLabel = document.getElementById('relStatus').selectedOptions[0].textContent;
  const deVal = document.getElementById('relDataDe').value;
  const ateVal = document.getElementById('relDataAte').value;
  const periodoTexto = (deVal || ateVal)
    ? `${deVal ? deVal.split('-').reverse().join('/') : 'Início'} até ${ateVal ? ateVal.split('-').reverse().join('/') : 'Hoje'}`
    : 'Todo o período registrado';

  document.getElementById('relContadorResumo').textContent = `${totReg} registro(s) incluído(s) no relatório`;

  const linhasHtml = lista.length === 0
    ? `<tr><td colspan="6" style="text-align:center; padding:22px; color:#64748b;">Nenhum registro encontrado para os critérios selecionados.</td></tr>`
    : lista.map(s => {
        const ehPonto = s.tipoRegistro === 'PONTO';
        const tipoPill = ehPonto
          ? '<span class="rp-pill rp-pill-amber">Esquec. Ponto</span>'
          : '<span class="rp-pill rp-pill-blue">Compensa</span>';

        const detalhe = ehPonto
          ? `<strong>${escapeHtml(s.dataInicio)}</strong><br><span style="color:#475569;">${escapeHtml(s.tipoMarcacao)}${s.horarioInformado ? ' • ' + escapeHtml(s.horarioInformado) : ''}</span>`
          : `<strong>${s.dataInicio === s.dataFim ? escapeHtml(s.dataInicio) : escapeHtml(s.dataInicio) + ' a ' + escapeHtml(s.dataFim)}</strong><br><span style="color:#475569;">${escapeHtml(s.qtdDias)} dia(s) • ${escapeHtml(s.periodo)}</span>`;

        let avalPill = '<span class="rp-pill rp-pill-amber">Pendente</span>';
        if (ehPonto || s.statusAval === 'Dispensado') avalPill = '<span class="rp-pill rp-pill-slate">Dispensado</span>';
        else if (s.statusAval === 'Autorizado') avalPill = '<span class="rp-pill rp-pill-green">Autorizado</span>';
        else if (s.statusAval === 'Não Autorizado') avalPill = '<span class="rp-pill rp-pill-red">Não Autorizado</span>';

        let emailPill = '<span class="rp-pill rp-pill-slate">Pendente</span>';
        if (s.statusEmail === 'E-mail Enviado') emailPill = '<span class="rp-pill rp-pill-green">Enviado</span>';
        else if (s.statusEmail === 'Encerrado' || s.statusAval === 'Não Autorizado') emailPill = '<span class="rp-pill rp-pill-slate">Encerrado</span>';

        return `
          <tr>
            <td>${tipoPill}<br><strong style="font-size:10px;">${escapeHtml(s.id)}</strong></td>
            <td><strong>${escapeHtml(s.colabNome)}</strong><br><span style="color:#475569;">Mat: ${escapeHtml(s.colabMatricula)}</span></td>
            <td>${detalhe}</td>
            <td>${escapeHtml(s.observacao)}<br><span style="color:#64748b;">Solic.: ${escapeHtml(s.solicitanteNome)}</span></td>
            <td>${avalPill}${s.avaliadoPor ? `<br><span style="color:#64748b; font-size:9px;">${escapeHtml(s.avaliadoPor)}</span>` : ''}</td>
            <td>${emailPill}${s.enviadoPor ? `<br><span style="color:#64748b; font-size:9px;">${escapeHtml(s.enviadoPor)}</span>` : ''}</td>
          </tr>
        `;
      }).join('');

  const isDocUnico = Boolean(RELATORIO_UNICO_ID && lista.length === 1);
  const regUnico = isDocUnico ? lista[0] : null;

  let corpoDocumentoHtml = '';
  if (regUnico) {
    const ehPonto = regUnico.tipoRegistro === 'PONTO';
    const dataRef = ehPonto
      ? `${escapeHtml(regUnico.dataInicio)}${regUnico.horarioInformado ? ' às ' + escapeHtml(regUnico.horarioInformado) : ''}`
      : (regUnico.dataInicio === regUnico.dataFim ? escapeHtml(regUnico.dataInicio) : `${escapeHtml(regUnico.dataInicio)} até ${escapeHtml(regUnico.dataFim)}`);

    const detalheExtra = ehPonto
      ? `${escapeHtml(regUnico.tipoMarcacao || '-')}`
      : `${escapeHtml(regUnico.qtdDias || '-')} dia(s) • ${escapeHtml(regUnico.periodo || '-')}`;

    corpoDocumentoHtml = `
      <div class="report-doc-single">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <strong style="font-size:13px; color:#0f172a;">Documento Individual de Registro — Protocolo ${escapeHtml(regUnico.id)}</strong>
          <span class="rp-pill ${ehPonto ? 'rp-pill-amber' : 'rp-pill-blue'}">${ehPonto ? 'Esquecimento de Ponto' : 'Compensa / Folga'}</span>
        </div>
        <div class="report-doc-grid">
          <div class="report-doc-field">
            <small>Colaborador</small>
            <div>${escapeHtml(regUnico.colabNome)} (Mat. ${escapeHtml(regUnico.colabMatricula)})</div>
          </div>
          <div class="report-doc-field">
            <small>Data de Registro</small>
            <div>${escapeHtml(regUnico.dataRegistro || '-')}</div>
          </div>
          <div class="report-doc-field">
            <small>${ehPonto ? 'Data / Horário da Ocorrência' : 'Período da Compensa'}</small>
            <div>${dataRef}</div>
          </div>
          <div class="report-doc-field">
            <small>${ehPonto ? 'Marcação Esquecida' : 'Quantidade e Período'}</small>
            <div>${detalheExtra}</div>
          </div>
          <div class="report-doc-field">
            <small>Solicitante</small>
            <div>${escapeHtml(regUnico.solicitanteNome || '-')} ${regUnico.solicitanteFuncao ? '(' + escapeHtml(regUnico.solicitanteFuncao) + ')' : ''}</div>
          </div>
          <div class="report-doc-field">
            <small>Situação Atual (Aval / E-mail RH)</small>
            <div>${escapeHtml(ehPonto ? 'Dispensado' : (regUnico.statusAval || 'Pendente'))} • ${escapeHtml(regUnico.statusEmail || 'Pendente')}</div>
          </div>
          <div class="report-doc-field report-doc-full">
            <small>Justificativa / Observação</small>
            <div>${escapeHtml(regUnico.observacao || 'Sem observação registrada.')}</div>
          </div>
          ${regUnico.avaliadoPor ? `
          <div class="report-doc-field">
            <small>Avaliado por</small>
            <div>${escapeHtml(regUnico.avaliadoPor)} ${regUnico.dataAval ? '• ' + escapeHtml(regUnico.dataAval) : ''}</div>
          </div>` : ''}
          ${regUnico.enviadoPor ? `
          <div class="report-doc-field">
            <small>E-mail Registrado por</small>
            <div>${escapeHtml(regUnico.enviadoPor)} ${regUnico.dataEmail ? '• ' + escapeHtml(regUnico.dataEmail) : ''}</div>
          </div>` : ''}
        </div>
      </div>
    `;
  } else {
    corpoDocumentoHtml = `
      <div class="rp-filter-summary">
        <div><strong>Solicitante:</strong> ${escapeHtml(solicitanteLabel)} • <strong>Escopo:</strong> ${escapeHtml(tipoLabel)} • ${escapeHtml(statusLabel)}</div>
        <div><strong>Período:</strong> ${escapeHtml(periodoTexto)}</div>
      </div>

      <div class="rp-kpis">
        <div class="rp-kpi-item" style="border-top-color:#1d4ed8;">
          <span>Total Listado</span>
          <strong>${totReg}</strong>
        </div>
        <div class="rp-kpi-item" style="border-top-color:#0ea5e9;">
          <span>Compensas</span>
          <strong>${totComp}</strong>
        </div>
        <div class="rp-kpi-item" style="border-top-color:#f59e0b;">
          <span>Esquec. Ponto</span>
          <strong>${totPonto}</strong>
        </div>
        <div class="rp-kpi-item" style="border-top-color:#10b981;">
          <span>Dias Compensa</span>
          <strong>${totDias}</strong>
        </div>
      </div>

      <div class="rp-table-wrap">
        <table class="rp-table">
          <thead>
            <tr>
              <th style="width:13%;">Tipo / ID</th>
              <th style="width:20%;">Colaborador</th>
              <th style="width:19%;">Data / Detalhes</th>
              <th style="width:24%;">Justificativa / Solicitante</th>
              <th style="width:12%;">Aval</th>
              <th style="width:12%;">E-mail RH</th>
            </tr>
          </thead>
          <tbody>
            ${linhasHtml}
          </tbody>
        </table>
      </div>
    `;
  }

  document.getElementById('reportPaperArea').innerHTML = `
    <div class="rp-banner">
      <div class="rp-brand">
        <div class="rp-logo-box">
          <img src="ellca_logo.png" alt="Ellca" onerror="this.style.display='none'; this.parentElement.innerHTML='<span style=&quot;color:#fff;font-weight:800;font-size:20px;&quot;>E</span>';" />
        </div>
        <div class="rp-brand-text">
          <h4>${isDocUnico ? 'Documento Individual — ' + escapeHtml(regUnico.id) : escapeHtml(tituloModelo)}</h4>
          <span>Ellca • Controle de Frequência e Folgas Compensatórias</span>
        </div>
      </div>
      <div class="rp-doc-meta">
        <div class="rp-doc-badge">${isDocUnico ? 'Documento da Linha' : escapeHtml(badgeModelo)}</div><br>
        <strong>Emissão:</strong> ${escapeHtml(dataEmissao)}<br>
        <strong>Emitido por:</strong> ${escapeHtml(USUARIO_ATUAL ? USUARIO_ATUAL.nome : '-')}
      </div>
    </div>

    ${corpoDocumentoHtml}

    <div class="rp-footer">
      <div>
        <strong>Portal de Compensas & Ponto • Ellca</strong><br>
        Documento gerado eletronicamente para comprovação, conferência e envio ao RH.
      </div>
      <div class="rp-signature">
        <div class="rp-signature-line">${escapeHtml(USUARIO_ATUAL ? USUARIO_ATUAL.nome : 'Responsável')}</div>
        <span>${escapeHtml(USUARIO_ATUAL ? USUARIO_ATUAL.funcao : '')}</span>
      </div>
    </div>
  `;
}

function gerarNomeArquivoPdf() {
  const hoje = new Date().toISOString().slice(0, 10);
  return `Relatorio_Compensas_Ponto_Ellca_${hoje}.pdf`;
}

// Garante que o preview esteja atualizado e as imagens (como o logo) tenham terminado de carregar
async function aguardarRenderizacaoRelatorio() {
  atualizarPreviewRelatorio();
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const imgs = Array.from(document.querySelectorAll('#reportPaperArea img'));
  await Promise.all(imgs.map(img => {
    if (img.complete) return Promise.resolve();
    return new Promise(res => {
      img.addEventListener('load', res, { once: true });
      img.addEventListener('error', res, { once: true });
      setTimeout(res, 800);
    });
  }));
}

// Gera o Blob do PDF sem cortar a parte inferior (rodapé + campo de assinatura)
async function gerarBlobPdfRelatorio() {
  await aguardarRenderizacaoRelatorio();
  const elemento = document.getElementById('reportPaperArea');
  if (!elemento || typeof html2pdf === 'undefined') {
    return null;
  }

  const larguraPdfPx = 700;

  // Usamos position:absolute fora da tela (em vez de fixed) para o html2canvas
  // não limitar a captura à altura visível da janela do navegador/celular.
  const wrapper = document.createElement('div');
  wrapper.style.cssText = [
    'position:absolute',
    'left:-9999px',
    'top:0',
    `width:${larguraPdfPx}px`,
    'overflow:visible',
    'z-index:-1',
    'pointer-events:none'
  ].join(';');

  const clone = elemento.cloneNode(true);
  clone.style.boxSizing = 'border-box';
  clone.style.width = `${larguraPdfPx}px`;
  clone.style.minWidth = `${larguraPdfPx}px`;
  clone.style.maxWidth = `${larguraPdfPx}px`;
  clone.style.boxShadow = 'none';
  clone.style.border = 'none';
  clone.style.borderRadius = '0';
  clone.style.margin = '0';
  clone.style.padding = '16px 20px 28px 20px';
  clone.style.background = '#ffffff';
  clone.style.color = '#0f172a';
  clone.style.overflow = 'visible';

  clone.querySelectorAll('*').forEach(node => {
    node.style.boxSizing = 'border-box';
    node.style.maxWidth = '100%';
    node.style.overflow = 'visible';
  });

  clone.querySelectorAll('.rp-pill, .badge').forEach(pill => {
    pill.style.whiteSpace = 'nowrap';
    pill.style.wordBreak = 'normal';
    pill.style.overflowWrap = 'normal';
    pill.style.flexShrink = '0';
  });

  const banner = clone.querySelector('.rp-banner');
  if (banner) {
    banner.style.paddingBottom = '12px';
    banner.style.marginBottom = '14px';
  }

  const docSingle = clone.querySelector('.report-doc-single');
  if (docSingle) {
    docSingle.style.padding = '14px 16px';
    docSingle.style.marginBottom = '16px';
  }

  const docGrid = clone.querySelector('.report-doc-grid');
  if (docGrid) {
    docGrid.style.gap = '10px 12px';
    docGrid.style.marginTop = '10px';
  }

  clone.querySelectorAll('.report-doc-field').forEach(f => {
    f.style.padding = '8px 10px';
  });

  const footer = clone.querySelector('.rp-footer');
  if (footer) {
    footer.style.marginTop = '18px';
    footer.style.paddingTop = '12px';
    footer.style.paddingBottom = '8px';
  }

  const sig = clone.querySelector('.rp-signature');
  if (sig) {
    sig.style.marginTop = '10px';
  }

  const sigLine = clone.querySelector('.rp-signature-line');
  if (sigLine) {
    sigLine.style.marginTop = '22px';
    sigLine.style.paddingTop = '6px';
  }

  // Evita que assinatura, rodapé ou linhas de tabela sejam divididos ao meio entre páginas
  clone.querySelectorAll('.rp-footer, .rp-signature, .report-doc-field, tr').forEach(bloco => {
    bloco.style.breakInside = 'avoid';
    bloco.style.pageBreakInside = 'avoid';
  });

  wrapper.appendChild(clone);
  document.body.appendChild(wrapper);

  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

  // Mede a parte mais baixa de todos os elementos filhos para garantir altura total exata
  const cloneRect = clone.getBoundingClientRect();
  let maxBottom = cloneRect.height;
  clone.querySelectorAll('*').forEach(el => {
    const r = el.getBoundingClientRect();
    const relBottom = r.bottom - cloneRect.top;
    if (relBottom > maxBottom) maxBottom = relBottom;
  });
  const alturaPdfPx = Math.ceil(maxBottom) + 24;

  try {
    const opt = {
      margin: [8, 10, 10, 10],
      filename: gerarNomeArquivoPdf(),
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        width: larguraPdfPx,
        height: alturaPdfPx,
        windowWidth: larguraPdfPx,
        windowHeight: alturaPdfPx,
        x: 0,
        y: 0,
        scrollX: 0,
        scrollY: 0
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'] }
    };

    const worker = html2pdf().set(opt).from(clone).toPdf();
    const pdf = await worker.get('pdf');

    // Remove apenas páginas finais realmente vazias (sem imagem Do nem operadores de texto Tj/TJ)
    const totalPaginas = pdf.internal.getNumberOfPages();
    if (totalPaginas > 1) {
      for (let p = totalPaginas; p >= 2; p--) {
        pdf.setPage(p);
        const ops = pdf.internal.pages[p] || [];
        const temConteudoVisual = ops.some(cmd =>
          typeof cmd === 'string' && (/\bDo\b/.test(cmd) || /\bTj\b/.test(cmd) || /\bTJ\b/.test(cmd))
        );
        if (!temConteudoVisual) {
          pdf.deletePage(p);
        }
      }
    }

    return pdf.output('blob');
  } finally {
    wrapper.remove(); // Sempre remove o elemento temporário do DOM
  }
}

function imprimirOuSalvarPdfNativo() {
  mostrarToast('Abrindo janela de impressão / Salvar como PDF...');
  setTimeout(() => window.print(), 120);
}

// Dispara o download do arquivo PDF gerado
async function baixarRelatorioPdf() {
  const btn = document.getElementById('btnBaixarPdf');
  const htmlOrig = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Gerando PDF...</span>';

  try {
    const blob = await gerarBlobPdfRelatorio();
    if (!blob || blob.size < 200) {
      imprimirOuSalvarPdfNativo();
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = gerarNomeArquivoPdf();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    mostrarToast('Relatório PDF baixado com sucesso!');
  } catch (err) {
    imprimirOuSalvarPdfNativo();
  } finally {
    btn.disabled = false;
    btn.innerHTML = htmlOrig;
  }
}

// Monta texto resumido para WhatsApp ou área de transferência
function montarTextoResumoRelatorio() {
  const lista = obterRegistrosRelatorio();
  const hoje = new Date().toLocaleDateString('pt-BR');
  const totComp = lista.filter(s => s.tipoRegistro === 'COMPENSA').length;
  const totPonto = lista.filter(s => s.tipoRegistro === 'PONTO').length;

  const linhas = lista.slice(0, 25).map(s => {
    const tipo = s.tipoRegistro === 'PONTO' ? 'Ponto' : 'Compensa';
    const data = s.dataInicio === s.dataFim ? s.dataInicio : `${s.dataInicio} a ${s.dataFim}`;
    const status = s.tipoRegistro === 'PONTO' ? s.statusEmail : `${s.statusAval} / ${s.statusEmail}`;
    return `• [${tipo}] ${s.colabNome} (${s.colabMatricula}) — ${data} | ${status}`;
  }).join('\n');

  const extra = lista.length > 25 ? `\n... e mais ${lista.length - 25} registro(s).` : '';

  return `*RELATÓRIO COMPENSAS & PONTO — ELLCA*\n` +
         `Emissão: ${hoje} | Por: ${USUARIO_ATUAL ? USUARIO_ATUAL.nome : '-'}\n` +
         `Total: ${lista.length} (${totComp} Compensas | ${totPonto} Esquec. Ponto)\n\n` +
         `${linhas || 'Nenhum registro no filtro.'}${extra}`;
}

async function copiarResumoRelatorio() {
  try {
    await navigator.clipboard.writeText(montarTextoResumoRelatorio());
    mostrarToast('Resumo executivo copiado para a área de transferência!');
  } catch (err) {
    alert('Não foi possível copiar automaticamente.');
  }
}

function compartilharViaWhatsApp() {
  const texto = encodeURIComponent(montarTextoResumoRelatorio());
  window.open(`https://wa.me/?text=${texto}`, '_blank', 'noopener');
}

// Usa Web Share API com arquivo PDF quando suportado; caso contrário, baixa o PDF
async function compartilharPdfNativo() {
  const btn = document.getElementById('btnCompartilharPdf');
  const htmlOrig = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span>Preparando PDF...</span>';
  }

  try {
    const blob = await gerarBlobPdfRelatorio();
    if (!blob || blob.size < 200) {
      if (navigator.share) {
        await navigator.share({
          title: 'Relatório Compensas & Ponto — Ellca',
          text: montarTextoResumoRelatorio()
        });
      } else {
        imprimirOuSalvarPdfNativo();
      }
      return;
    }

    const nomeArquivo = gerarNomeArquivoPdf();
    const arquivo = new File([blob], nomeArquivo, { type: 'application/pdf' });

    if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
      await navigator.share({
        title: 'Relatório Compensas & Ponto — Ellca',
        text: 'Segue em anexo o relatório executivo de Compensas e Esquecimento de Ponto (Ellca).',
        files: [arquivo]
      });
      mostrarToast('Relatório PDF compartilhado!');
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = nomeArquivo;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      mostrarToast('PDF gerado e baixado! Anexe no WhatsApp ou E-mail.');
    }
  } catch (err) {
    if (err && err.name !== 'AbortError') {
      await baixarRelatorioPdf();
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = htmlOrig;
    }
  }
}

async function compartilharRelatorioRapido() {
  abrirModalRelatorio();
  await new Promise(r => setTimeout(r, 180));
  await compartilharPdfNativo();
}


// ============================================================================
// 7. RESTAURAÇÃO AUTOMÁTICA DE SESSÃO AO RECARREGAR A PÁGINA
// ============================================================================
(async function restaurarSessao() {
  const salvo = localStorage.getItem('ellca_compensas_user');
  if (!salvo) return;
  try {
    USUARIO_ATUAL = JSON.parse(salvo);
    iniciarPainel();
    const res = await chamarApi('atualizarDadosPainel');
    LISTA_EFETIVO = res.efetivo || [];
    LISTA_SOLICITACOES = res.solicitacoes || [];
    renderizarTudo();
  } catch (err) {
    localStorage.removeItem('ellca_compensas_user');
  }
})();
