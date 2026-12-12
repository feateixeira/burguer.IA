/** Erro esperado ao enviar (vira resposta 4xx/503 com código). */
export class SendError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}
