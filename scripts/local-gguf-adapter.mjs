/** Optional node-llama-cpp adapter; the inference runtime and weights are not bundled. */
export async function makeDecider(schema, seed) {
  const { getLlama, LlamaChatSession } = await import(process.env.AUTONOMY_LLAMA_MODULE || 'node-llama-cpp');
  const llama = await getLlama({gpu:false});
  const model = await llama.loadModel({modelPath:process.env.AUTONOMY_GGUF});
  const context = await model.createContext({contextSize:4096,threads:Math.min(4,Number(process.env.AUTONOMY_THREADS)||4)});
  const grammar = await llama.createGrammarForJsonSchema(schema);
  const sequence = context.getSequence();
  return async (system, observation, turn) => {
    const session = new LlamaChatSession({contextSequence:sequence,systemPrompt:system,autoDisposeSequence:false});
    try {
      return await session.prompt(observation,{grammar,maxTokens:155,temperature:0.65,seed:seed+turn});
    } finally { session.dispose({disposeSequence:false}); }
  };
}
