import type { ModelId } from '../models';
import type { ProviderId } from '../providers';

/**
 * Textes français — dictionnaire de référence : `en.ts` doit avoir exactement
 * la même forme (vérifié par TypeScript). Partagé avec les routes API.
 */
export const fr = {
  common: {
    retry: 'Réessayer',
    cancel: 'Annuler',
    save: 'Enregistrer',
    copy: 'Copier',
    copied: 'Copié',
  },
  welcome: {
    title: (name: string) => `Bonjour, je suis ${name}`,
    subtitle: 'Comment puis-je vous aider aujourd’hui ?',
    suggestions: [
      {
        title: 'Explique-moi',
        subtitle: 'la relativité comme si j’avais 12 ans',
        prompt: 'Explique-moi la relativité restreinte comme si j’avais 12 ans.',
      },
      {
        title: 'Aide-moi à écrire',
        subtitle: 'un e-mail pour décaler une réunion',
        prompt: 'Aide-moi à écrire un e-mail poli pour décaler une réunion à la semaine prochaine.',
      },
      {
        title: 'Écris du code',
        subtitle: 'un hook React pour debouncer',
        prompt: 'Écris un hook React en TypeScript pour debouncer une valeur, avec un exemple.',
      },
      {
        title: 'Planifie',
        subtitle: '3 jours à Lisbonne, petit budget',
        prompt: 'Planifie un séjour de 3 jours à Lisbonne avec un petit budget.',
      },
    ],
  },
  header: {
    openHistory: 'Ouvrir l’historique',
    newChat: 'Nouveau chat',
    modelA11y: (label: string) => `Modèle : ${label}. Changer de modèle`,
    closeMenu: 'Fermer le menu',
  },
  composer: {
    placeholder: (name: string) => `Écrivez à ${name}…`,
    input: 'Message',
    send: 'Envoyer',
    stop: 'Arrêter la génération',
    scrollToBottom: 'Aller en bas de la conversation',
  },
  message: {
    copyHint: 'Appui long pour copier',
    regenerate: 'Régénérer',
    interrupted: 'Réponse interrompue',
    thinking: (name: string) => `${name} réfléchit…`,
    copyCode: 'Copier le code',
    errorTitle: 'La réponse n’a pas pu aboutir',
  },
  chatErrors: {
    refusal: (name: string) => `${name} ne peut pas répondre à cette demande. Essayez de la reformuler.`,
    interrupted: 'La connexion a été interrompue avant la fin de la réponse.',
    missingReply: 'Ce message n’a pas encore reçu de réponse.',
    loadFailed: 'Impossible de charger cette conversation.',
    saveFailed: 'Impossible d’enregistrer le message sur l’appareil.',
    unexpected: 'Erreur inattendue.',
  },
  network: {
    unreachable: 'Connexion impossible. Vérifiez votre réseau et réessayez.',
    unexpected: 'Erreur réseau inattendue.',
    status: (status: number) => `Le serveur a répondu ${status}.`,
    emptyResponse: 'Réponse vide du serveur.',
    invalidResponse: 'Réponse invalide du serveur.',
  },
  sidebar: {
    newChat: 'Nouveau chat',
    search: 'Rechercher',
    searchA11y: 'Rechercher dans l’historique',
    clearSearch: 'Effacer la recherche',
    noResults: 'Aucun résultat',
    noConversations: 'Aucune conversation',
    tryOtherWords: 'Essayez avec d’autres mots.',
    emptyHint: 'Vos conversations apparaîtront ici.',
    settings: 'Réglages',
    settingsA11y: (provider: string) => `Réglages. IA active : ${provider}`,
    privacy: 'Historique stocké uniquement sur cet appareil',
    closeHistory: 'Fermer l’historique',
    groups: {
      today: 'Aujourd’hui',
      yesterday: 'Hier',
      week: '7 derniers jours',
      older: 'Plus ancien',
    },
  },
  conversation: {
    defaultTitle: 'Nouveau chat',
    delete: 'Supprimer',
    deleteA11y: 'Supprimer la conversation',
    rowHint: 'Appui long pour renommer, glisser vers la gauche pour supprimer',
    renameTitle: 'Renommer la conversation',
    renamePlaceholder: 'Titre',
  },
  settings: {
    title: 'Réglages',
    close: 'Fermer les réglages',
    assistantSection: 'Assistant IA',
    assistantCaption: 'Choisissez l’IA qui répond à vos messages.',
    checkFailed: 'Vérification impossible',
    retryCheck: 'Réessayer la vérification',
    noneAvailable: 'Aucune IA n’est disponible pour le moment. Réessayez plus tard.',
    fellBack: (preferred: string, used: string) =>
      `${preferred} n’est plus disponible : ${used} est utilisé en attendant.`,
    unavailable: 'Indisponible pour le moment',
    unknown: 'Disponibilité inconnue',
    appearanceSection: 'Apparence',
    theme: { system: 'Système', light: 'Clair', dark: 'Sombre' },
    languageSection: 'Langue',
    systemLanguage: 'Système',
  },
  providers: {
    anthropic: 'Nuancé, excellent en écriture et en code',
    openai: 'Polyvalent, rapide et créatif',
    deepseek: 'Raisonnement approfondi, très économique',
  } satisfies Record<ProviderId, string> as Record<ProviderId, string>,
  models: {
    'claude-sonnet-5-5': 'Intelligent et polyvalent',
    'claude-haiku-5-5': 'Ultra rapide',
    'gpt-6.2-sol': 'Intelligent et polyvalent',
    'gpt-6-luna': 'Ultra rapide',
    'deepseek-v4-pro': 'Raisonnement avancé',
    'deepseek-flash': 'Rapide et économique',
  } satisfies Record<ModelId, string> as Record<ModelId, string>,
  /** Messages des routes API, affichés tels quels dans l'app. */
  server: {
    invalidJson: 'Corps JSON invalide.',
    invalidRequest: 'Requête invalide.',
    unexpected: 'Erreur inattendue du serveur.',
    titleUnavailable: 'Titre indisponible.',
    titleEmpty: 'Titre vide.',
    missingKey: (name: string) =>
      `${name} n’est pas disponible pour le moment. Choisissez une autre IA dans les Réglages.`,
    invalidKey: (envVar: string) => `Clé API invalide. Vérifiez ${envVar} dans .env.`,
    forbidden: 'Cette clé API n’a pas accès à ce modèle.',
    modelNotFound: 'Modèle introuvable pour cette clé API.',
    rateLimited: 'Trop de requêtes pour le moment. Réessayez dans un instant.',
    billing: (company: string) => `Crédits API ${company} épuisés : rechargez le compte de l’API.`,
    billingAnthropic:
      'Crédits API épuisés. L’API Claude est facturée à part des abonnements Claude (Pro, Max, Claude Code) : ajoutez des crédits sur platform.claude.com → Billing.',
    badRequest: (detail: string) => `Requête refusée par l’API : ${detail}`,
    overloaded: (name: string) => `${name} est momentanément surchargé. Réessayez.`,
    connection: (company: string) => `Impossible de joindre l’API ${company} depuis le serveur.`,
    apiError: (company: string, status: string) => `Erreur de l’API ${company} (${status}).`,
  },
};

export type Messages = typeof fr;
