import {
  GraphQLError,
  Kind,
  type ASTVisitor,
  type FragmentDefinitionNode,
  type SelectionSetNode,
  type ValidationContext,
  type ValidationRule,
} from "graphql";
import { AppError } from "./errors";

/**
 * Query-shape protection: maximum depth, estimated cost (complexity) and
 * production introspection control. Runs during validation, before any
 * resolver executes, so abusive queries never touch the database.
 */

function collectFragments(context: ValidationContext): Map<string, FragmentDefinitionNode> {
  const map = new Map<string, FragmentDefinitionNode>();
  for (const def of context.getDocument().definitions) {
    if (def.kind === Kind.FRAGMENT_DEFINITION) map.set(def.name.value, def);
  }
  return map;
}

function selectionDepth(
  set: SelectionSetNode | undefined,
  fragments: Map<string, FragmentDefinitionNode>,
  seen: Set<string>,
): number {
  if (!set) return 0;
  let max = 0;
  for (const sel of set.selections) {
    if (sel.kind === Kind.FIELD) {
      if (sel.name.value.startsWith("__")) continue;
      max = Math.max(max, sel.selectionSet ? 1 + selectionDepth(sel.selectionSet, fragments, seen) : 1);
    } else if (sel.kind === Kind.INLINE_FRAGMENT) {
      max = Math.max(max, selectionDepth(sel.selectionSet, fragments, seen));
    } else if (sel.kind === Kind.FRAGMENT_SPREAD) {
      const name = sel.name.value;
      if (seen.has(name)) continue; // cycles are reported by graphql-js itself
      const frag = fragments.get(name);
      if (frag) max = Math.max(max, selectionDepth(frag.selectionSet, fragments, new Set([...seen, name])));
    }
  }
  return max;
}

export function depthLimitRule(maxDepth: number): ValidationRule {
  return (context: ValidationContext): ASTVisitor => {
    const fragments = collectFragments(context);
    return {
      OperationDefinition(node) {
        const depth = selectionDepth(node.selectionSet, fragments, new Set());
        if (depth > maxDepth) {
          context.reportError(
            new AppError("QUERY_TOO_COMPLEX", `Query depth ${depth} exceeds the maximum of ${maxDepth}.`),
          );
        }
      },
    };
  };
}

const LIST_ARGS = ["first", "limit", "last"];
const DEFAULT_LIST_SIZE = 20;

function selectionCost(
  set: SelectionSetNode | undefined,
  fragments: Map<string, FragmentDefinitionNode>,
  variables: Record<string, unknown>,
  seen: Set<string>,
): number {
  if (!set) return 0;
  let cost = 0;
  for (const sel of set.selections) {
    if (sel.kind === Kind.FIELD) {
      if (sel.name.value.startsWith("__")) continue;
      let multiplier = 1;
      for (const arg of sel.arguments ?? []) {
        if (!LIST_ARGS.includes(arg.name.value)) continue;
        if (arg.value.kind === Kind.INT) multiplier = Number(arg.value.value);
        else if (arg.value.kind === Kind.VARIABLE) {
          const v = variables[arg.value.name.value];
          multiplier = typeof v === "number" ? v : DEFAULT_LIST_SIZE;
        }
      }
      const children = selectionCost(sel.selectionSet, fragments, variables, seen);
      cost += 1 + Math.max(1, multiplier) * children;
    } else if (sel.kind === Kind.INLINE_FRAGMENT) {
      cost += selectionCost(sel.selectionSet, fragments, variables, seen);
    } else if (sel.kind === Kind.FRAGMENT_SPREAD) {
      const name = sel.name.value;
      if (seen.has(name)) continue;
      const frag = fragments.get(name);
      if (frag) cost += selectionCost(frag.selectionSet, fragments, variables, new Set([...seen, name]));
    }
  }
  return cost;
}

export function estimateCost(
  document: { definitions: readonly unknown[] },
  context: ValidationContext,
  variables: Record<string, unknown> = {},
): number {
  const fragments = collectFragments(context);
  let total = 0;
  for (const def of document.definitions as { kind: string; selectionSet?: SelectionSetNode }[]) {
    if (def.kind === Kind.OPERATION_DEFINITION) total += selectionCost(def.selectionSet, fragments, variables, new Set());
  }
  return total;
}

export function complexityLimitRule(maxCost: number, getVariables: () => Record<string, unknown> = () => ({})): ValidationRule {
  return (context: ValidationContext): ASTVisitor => ({
    Document: {
      leave(node) {
        const cost = estimateCost(node, context, getVariables());
        if (cost > maxCost) {
          context.reportError(new AppError("QUERY_TOO_COMPLEX", `Query cost ${cost} exceeds the maximum of ${maxCost}.`));
        }
      },
    },
  });
}

export function noIntrospectionRule(): ValidationRule {
  return (context: ValidationContext): ASTVisitor => ({
    Field(node) {
      if (node.name.value === "__schema" || node.name.value === "__type") {
        context.reportError(new GraphQLError("Introspection is disabled.", { nodes: [node] }));
      }
    },
  });
}

/** Maximum number of aliased root fields, to stop alias-based batching abuse. */
export function maxAliasesRule(maxAliases: number): ValidationRule {
  return (context: ValidationContext): ASTVisitor => {
    let aliases = 0;
    return {
      Field(node) {
        if (node.alias) aliases++;
      },
      Document: {
        leave() {
          if (aliases > maxAliases) {
            context.reportError(new AppError("QUERY_TOO_COMPLEX", `Too many aliases (${aliases}); the maximum is ${maxAliases}.`));
          }
        },
      },
    };
  };
}
