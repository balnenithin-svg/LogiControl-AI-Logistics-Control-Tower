const SHIPMENT_REFERENCE = '(?:shipment|package|parcel|order|delivery|consignment)';

/** Detect questions framed as updates about the user's own shipment. */
export function isPersonalShipmentInquiry(query: string): boolean {
  const normalized = query.toLowerCase().replace(/[’‘]/g, "'");

  const personalReference = new RegExp(
    `\\b(?:my|mine|our|ours)\\b.{0,50}\\b${SHIPMENT_REFERENCE}s?\\b`,
    'i'
  );
  if (personalReference.test(normalized)) return true;

  // Also catch direct customer-style questions that omit a possessive.
  const directStatusOrLocation = new RegExp(
    `\\b(?:where\\s+(?:is|are)|when\\s+(?:will|should)|what\\s+(?:is|'s)\\s+(?:the\\s+)?(?:current\\s+)?(?:status|location|eta)\\s+(?:of|for))\\s+(?:(?:the|this|that)\\s+)?${SHIPMENT_REFERENCE}s?\\b`,
    'i'
  );
  const directDeliveryProblem = new RegExp(
    `\\bwhy\\s+(?:is|was|hasn't|has\\s+not|has\\s+never|didn't|did\\s+not)\\s+(?:(?:the|this|that)\\s+)?${SHIPMENT_REFERENCE}s?\\b`,
    'i'
  );

  return directStatusOrLocation.test(normalized) || directDeliveryProblem.test(normalized);
}

/** The customer inquiry redirect applies only to Operations assistant requests. */
export function shouldRedirectPersonalShipmentInquiry(role: string | undefined, query: string): boolean {
  return role === 'operations' && isPersonalShipmentInquiry(query);
}

type AssistantRole = 'admin' | 'operations' | 'dispatcher' | 'customer_support';
type QuestionIntent = AssistantRole | 'unrelated';

const ADMIN_INTENT = /\b(admin(?:istration|istrative)?|user management|manage users|user accounts?|user permissions?|account permissions?|permissions? management|change permissions?|provision(?:ing)? users?|invite (?:a )?(?:new )?(?:users?|team members?)|create (?:a )?(?:new )?(?:users?|accounts?)|delete (?:a )?users?|assign(?:ing)? (?:user )?roles?|change (?:a )?user roles?|role assignment|access control|organization management|company management|overall management|management (?:overview|structure|responsibilities|process)|system settings|platform settings)\b/i;
const DISPATCH_INTENT = /\b(dispatch(?:es|ing)?|dispatcher|dispatch assignment|dispatch queue|pending dispatch|missed dispatch|dispatch schedule|dispatch status|dispatch escalation|route planning|route management|route schedules?|route optimization|route assignment|plan(?:ning)? routes?|manage routes?|route assignment|schedule management|manage schedules?|schedule(?:s|d|ing)? (?:drivers?|shipments?|runs?)|allocate (?:shipments?|orders?|packages?|drivers?)|allocation|assign(?:ed|ing|ment)? (?:a |the )?(?:shipments?|orders?|drivers?|routes?)|put (?:the )?drivers? on (?:a )?route)\b/i;
const OPERATIONAL_INTENT = /\b(shipment monitoring|monitor(?:ing)? shipments?|telemetry|gps|delay(?:ed|s|ing)?|congestion|warehouse congestion|bad weather|weather(?:-related)?|disruption|investigation(?: steps?| procedures?| process)?|investigat(?:e|ion)|exception handling|operational exceptions?|shipment exceptions?|handle exceptions?|escalat(?:e|ion|ed|ing)|when.{0,35}escalat|escalation conditions?|root causes?|(?:major|main) causes?|causes? of (?:delivery )?delays?|delay (?:analysis|analytics|trends?|rates?|investigation)|lateness (?:analysis|trends?|rates?)|late deliveries by|on[- ]time rates?|breakdown by (?:city|destination|region)|delivery performance|operational insights?|operational metrics|operational actions|operational recommendations?|recommendations? for operations|what actions|what steps|what should (?:the )?operations? team|how should (?:the )?operations? team|reduce (?:delivery )?delays?|management reports?|kpis?|average delivery|which shipments|which destinations|destinations? (?:with|have) (?:the )?(?:highest|lowest)|require investigation|need investigation|\bsop\b|standard operating procedures?|operations? (?:sop|polic(?:y|ies)|procedures?|protocols?)|cold[- ]chain|temperature (?:thresholds?|excursions?)|carrier (?:polic(?:y|ies)|sla)|hub cutoff|linehaul|\bsla\b)\b/i;
const CUSTOMER_INTENT = /\b(customer inquiries|customer inquiry|customer complaint|complaint about|complain about|delivery update|delivery updates|estimated delivery|estimated arrival|eta|order status|status of (?:the )?order|shipment status|delivery status|tracking|track (?:my|our|the|this|a) shipment|where is my|where is our|when will my|when should my|arrival update)\b/i;
const PERSONAL_CUSTOMER_QUESTION = /\b(?:where\s+(?:is|are)|when\s+(?:will|should)|what\s+(?:is|'s)\s+(?:the\s+)?(?:current\s+)?(?:status|location|eta)\s+(?:of|for)|why\s+(?:is|was|hasn't|has\s+not|didn't|did\s+not))\b.{0,45}\b(?:shipment|package|parcel|order|delivery|consignment)\b/i;

const ROLE_REDIRECT: Record<AssistantRole, string> = {
  admin: 'This question belongs to the Admin assistant. Please ask about administration, user management, access control, or organization management there.',
  operations: 'This question belongs to the Operations assistant. Please ask about shipment monitoring, delay analysis, operational exceptions, delivery performance, or Operations SOPs there.',
  dispatcher: 'This question belongs to the Dispatcher assistant. Please ask about dispatch assignments, routes, schedules, shipment allocation, or dispatch escalations there.',
  customer_support: 'This question belongs to the Customer Support assistant. Please ask about personal shipment tracking, order status, delivery updates, estimated delivery, or customer inquiries there.'
};

const ROLE_SCOPE_DECLINE: Record<AssistantRole, string> = {
  admin: 'I can only help with administration, user management, access control, and organization-level management.',
  operations: 'I can only assist with logistics operations topics such as shipment monitoring, delivery delays, operational exceptions, and Operations policies.',
  dispatcher: 'I can help with dispatch assignments, routes, schedules, shipment allocation, dispatch status, and dispatch escalations.',
  customer_support: 'I can help with personal shipment tracking, order status, delivery updates, estimated delivery information, and shipment-related complaints.'
};

function classifyQuestionIntents(query: string): QuestionIntent[] {
  const normalized = query.toLowerCase().replace(/[’‘]/g, "'");
  const intents: AssistantRole[] = [];

  if (ADMIN_INTENT.test(normalized)) intents.push('admin');
  if (DISPATCH_INTENT.test(normalized)) intents.push('dispatcher');
  if (isPersonalShipmentInquiry(normalized) || PERSONAL_CUSTOMER_QUESTION.test(normalized) || CUSTOMER_INTENT.test(normalized)) {
    intents.push('customer_support');
  }
  if (OPERATIONAL_INTENT.test(normalized)) intents.push('operations');

  return intents.length > 0 ? intents : ['unrelated'];
}

/** Return a redirect or scope decline for any authenticated assistant role. */
export function getRoleSpecificAssistantRedirect(role: string | undefined, query: string): string | null {
  if (role !== 'admin' && role !== 'operations' && role !== 'dispatcher' && role !== 'customer_support') {
    return 'I cannot answer this request because the authenticated assistant role could not be verified.';
  }

  // Admins can query all assistant knowledge areas; route authentication and
  // document access controls remain enforced outside this topic guard.
  if (role === 'admin') return null;

  const intents = classifyQuestionIntents(query);
  if (intents.length === 1 && intents[0] === role) return null;
  if (intents.length === 1 && intents[0] !== 'unrelated') {
    if (role === 'operations' && intents[0] === 'customer_support' && isPersonalShipmentInquiry(query)) {
      return 'This is a customer shipment inquiry. Please use the Customer Support assistant for personal shipment tracking and delivery updates.';
    }
    return ROLE_REDIRECT[intents[0]];
  }
  if (intents.length > 1) {
    const otherRoles = intents.filter((intent): intent is AssistantRole => intent !== 'unrelated' && intent !== role);
    if (otherRoles.length === 1) return ROLE_REDIRECT[otherRoles[0]];
    if (otherRoles.length > 1) {
      const assistantNames = otherRoles.map(otherRole =>
        otherRole === 'customer_support' ? 'Customer Support' : `${otherRole[0].toUpperCase()}${otherRole.slice(1)}`
      );
      return `This request combines multiple role areas. Please split the questions and use the ${assistantNames.join(' and ')} assistants for those topics.`;
    }
  }
  return ROLE_SCOPE_DECLINE[role];
}
