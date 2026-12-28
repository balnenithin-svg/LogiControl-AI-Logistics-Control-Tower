export type WorkflowStep = {
  name: string;
  status?: string;
  message?: string;
};

export type WorkflowState = {
  orderId: string;
  currentOperator: string;
  proposedOperator: string;
  approvalMessage: string;
  threadId: string;
  status: string;
  steps: WorkflowStep[];
};

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const stringValue = (...values: unknown[]): string => {
  const value = values.find((item) => typeof item === 'string' && item.trim());
  return typeof value === 'string' ? value.trim() : '';
};

const parseWorkflowSteps = (stepsRaw: unknown): WorkflowStep[] => {
  if (!Array.isArray(stepsRaw)) return [];
  return stepsRaw.map((entry, index) => {
    if (typeof entry === 'string') return { name: entry };
    const step = asRecord(entry);
    return {
      name: stringValue(step.name, step.step, step.node) || `Step ${index + 1}`,
      status: stringValue(step.status),
      message: stringValue(step.message, step.detail, step.error)
    };
  });
};

const ALLOWED_START_STATUSES = new Set([
  'awaiting_approval',
  'completed',
  'complete',
  'success',
  'succeeded',
  'rejected',
  'failed'
]);

/**
 * Parses a `/agent/reassign/start` response into normalized `WorkflowState`.
 */
export function parseStartWorkflowResponse(
  data: Record<string, unknown>,
  fallbackOrderId: string,
  fallbackOperator: string
): WorkflowState {
  const state = asRecord(data.state);
  const status = stringValue(data.status, state.status).toLowerCase();
  if (!status) {
    throw new Error('The Agent API response did not include a workflow status.');
  }

  const threadId = stringValue(
    data.thread_id,
    data.threadId,
    state.thread_id,
    state.threadId,
    asRecord(data.config).thread_id,
    asRecord(asRecord(data.config).configurable).thread_id
  );

  if (status === 'awaiting_approval' && !threadId) {
    throw new Error('The workflow is awaiting approval, but the API response did not include a thread ID.');
  }

  if (!ALLOWED_START_STATUSES.has(status)) {
    throw new Error(`The Agent API returned an unrecognized workflow status: ${status}.`);
  }

  return {
    orderId: stringValue(data.order_id, state.order_id, fallbackOrderId),
    currentOperator: stringValue(
      data.current_operator,
      state.current_operator,
      data.previous_operator,
      state.previous_operator
    ),
    proposedOperator: stringValue(
      data.new_operator,
      state.new_operator,
      data.proposed_operator,
      state.proposed_operator,
      fallbackOperator
    ),
    approvalMessage: stringValue(
      data.approval_message,
      state.approval_message,
      data.error,
      state.error,
      data.detail,
      state.detail,
      data.reason,
      state.reason,
      data.message,
      state.message
    ),
    threadId,
    status,
    steps: parseWorkflowSteps(data.steps ?? state.steps ?? data.workflow_steps)
  };
}

/**
 * Parses a `/agent/reassign/:threadId/decision` response onto the current `WorkflowState`.
 */
export function parseDecisionWorkflowResponse(
  data: Record<string, unknown>,
  previous: WorkflowState
): WorkflowState {
  const state = asRecord(data.state);
  const status = stringValue(data.status, state.status).toLowerCase();
  if (!status) {
    throw new Error('The Agent API decision response did not include a workflow status.');
  }

  const stepsRaw = data.steps ?? state.steps ?? data.workflow_steps;
  const steps = Array.isArray(stepsRaw) ? parseWorkflowSteps(stepsRaw) : previous.steps;

  return {
    ...previous,
    status,
    steps,
    currentOperator: stringValue(data.current_operator, asRecord(data.result).operator, previous.currentOperator),
    proposedOperator: stringValue(data.proposed_operator, asRecord(data.result).operator, previous.proposedOperator),
    approvalMessage: stringValue(
      data.error,
      state.error,
      data.detail,
      state.detail,
      data.reason,
      state.reason,
      data.message,
      state.message,
      previous.approvalMessage
    )
  };
}
