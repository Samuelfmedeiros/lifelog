#!/usr/bin/env python3
"""Guard de ortografia PT do LifeLog: palavras que em pt-BR NUNCA ficam sem acento.

Regra do Samuel (14/12/2026): "muitos erros de português e tradução e escrita" no blog
(ex.: herói, aconontendo). Só olha PROSA: frontmatter, blocos ```, inline code, JSON,
comandos e saidas citadas ficam de fora (la a palavra sem acento pode ser literal, e
"SO" maiusculo e sigla). Lista conservadora: nenhuma palavra ambigua (alias, analise,
limite, pena, so, numero nao entra).
"""
import re
import sys
import glob
import os

# palavra -> forma correta
D = {
    "voce": "você", "voces": "vocês", "tambem": "também", "nao": "não", "ja": "já",
    "ate": "até", "apos": "após", "acao": "ação", "acoes": "ações", "traducao": "tradução",
    "portugues": "português", "ingles": "inglês", "codigo": "código", "codigos": "códigos",
    "topico": "tópico", "topicos": "tópicos", "proximo": "próximo", "proxima": "próxima",
    "proximos": "próximos", "proximas": "próximas", "ultimo": "último", "ultima": "última",
    "ultimos": "últimos", "ultimas": "últimas", "unico": "único", "unica": "única",
    "unicos": "únicos", "unicas": "únicas", "otimo": "ótimo", "otima": "ótima",
    "endereco": "endereço", "enderecos": "endereços", "servico": "serviço",
    "servicos": "serviços", "historico": "histórico", "historicos": "históricos",
    "versao": "versão", "versoes": "versões", "conteudo": "conteúdo",
    "conteudos": "conteúdos", "relatorio": "relatório", "relatorios": "relatórios",
    "usuario": "usuário", "usuarios": "usuários", "titulo": "título",
    "titulos": "títulos", "video": "vídeo", "videos": "vídeos", "audio": "áudio",
    "audios": "áudios", "midia": "mídia", "midias": "mídias", "proprio": "próprio",
    "propria": "própria", "proprios": "próprios", "proprias": "próprias",
    "especifico": "específico",
    "especifica": "específica", "especificos": "específicos", "especificas": "específicas",
    "tecnico": "técnico", "tecnica": "técnica", "tecnicos": "técnicos",
    "tecnicas": "técnicas", "automatico": "automático", "automatica": "automática",
    "automaticos": "automáticos", "automaticas": "automáticas", "solucao": "solução",
    "solucoes": "soluções", "configuracao": "configuração",
    "configuracoes": "configurações", "execucao": "execução", "execucoes": "execuções",
    "migracao": "migração", "migracoes": "migrações", "producao": "produção",
    "validacao": "validação", "validacoes": "validações", "investigacao": "investigação",
    "investigacoes": "investigações", "correcao": "correção", "correcoes": "correções",
    "protecao": "proteção", "protecoes": "proteções", "excecao": "exceção",
    "excecoes": "exceções", "licao": "lição", "licoes": "lições", "razao": "razão",
    "razoes": "razões", "visao": "visão", "visoes": "visões", "decisao": "decisão",
    "decisoes": "decisões", "extensao": "extensão", "extensoes": "extensões",
    "manutencao": "manutenção", "referencia": "referência", "referencias": "referências",
    "experiencia": "experiência", "experiencias": "experiências", "tendencia": "tendência",
    "evidencia": "evidência", "evidencias": "evidências", "ciencia": "ciência",
    "sequencia": "sequência", "sequencias": "sequências", "frequencia": "frequência",
    "consequencia": "consequência", "influencia": "influência", "diferenca": "diferença",
    "diferencas": "diferenças", "preferencia": "preferência",
    "transferencia": "transferência", "aparencia": "aparência",
    "ocorrencia": "ocorrência", "ocorrencias": "ocorrências", "emergencia": "emergência",
    "emergencias": "emergências", "urgencia": "urgência", "agencia": "agência",
    "carencia": "carência", "sentenca": "sentença", "funcao": "função",
    "funcoes": "funções", "criacao": "criação", "avaliacao": "avaliação",
    "otimizacao": "otimização", "atualizacao": "atualização",
    "atualizacoes": "atualizações", "reducao": "redução", "introducao": "introdução",
    "distribuicao": "distribuição", "condicao": "condição", "condicoes": "condições",
    "transicao": "transição", "missao": "missão", "missoes": "missões",
    "discussao": "discussão", "conexao": "conexão", "conexoes": "conexões",
    "sessao": "sessão", "sessoes": "sessões", "grafico": "gráfico",
    "graficos": "gráficos", "area": "área", "areas": "áreas", "pagina": "página",
    "paginas": "páginas", "regiao": "região", "regioes": "regiões",
    # "publica"/"publico" NAO entra: tambem e forma verbal valida ("o blog publica",
    # "eu publico") — corrigir daria falso positivo. Ambiguas ficam fora por design:
    # so, analise, limite, pena, alias, numero, e, esta.
    "aconontendo": "acontecendo",
}

# linha tecnica: nao contar (codigo citado, JSON, comando, tabela, output)
TECH = re.compile(r"[`{}$/\\]|=>|rc=|http|^\s*\||\|")

def prosa_lines(text):
    """Gera (numero_linha, linha) so da prosa: sem frontmatter, sem bloco ```."""
    fm = re.match(r"^---\n.*?\n---\n", text, flags=re.S)
    if fm:
        text = text[fm.end():]
    inblk = False
    for i, ln in enumerate(text.splitlines(), 1):
        if ln.strip().startswith("```"):
            inblk = not inblk
            continue
        if inblk or not ln.strip():
            continue
        yield i, ln

def main():
    raiz = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src/content/posts")
    erros = 0
    arquivos = 0
    for p in sorted(glob.glob(os.path.join(raiz, "*.mdx"))):  # so PT: en/ nao entra
        texto = open(p, encoding="utf-8", errors="ignore").read()
        achs = []
        for n, ln in prosa_lines(texto):
            if TECH.search(ln):
                continue
            fora = ln.split("`")
            for seg in range(0, len(fora), 2):
                for w, certo in D.items():
                    for m in re.finditer(r"(?<![\w-])" + re.escape(w) + r"(?![\w-])", fora[seg], re.I):
                        achs.append((n, m.group(0), certo, fora[seg].strip()[:90]))
        if achs:
            arquivos += 1
            erros += len(achs)
            print(f"--- {os.path.basename(p)}")
            for n, w, certo, ctx in achs[:5]:
                print(f"  L{n}: '{w}' -> '{certo}' | {ctx}")
    print(f"--- {erros} ocorrencia(s) em {arquivos} arquivo(s)")
    return 1 if erros else 0

if __name__ == "__main__":
    sys.exit(main())