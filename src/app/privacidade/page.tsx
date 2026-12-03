import type {
  Metadata,
} from "next";

import Link from "next/link";

import {
  Fill,
  LegalDocument,
  LegalList,
  LegalSection,
} from "@/features/legal/components/legal-document";

import {
  getLegalProvider,
  LEGAL_CONTACT_EMAIL,
  SUBPROCESSORS,
} from "@/features/legal/legal-info";

export const metadata: Metadata = {
  title: "Política de Privacidade",
};

/*
 * MINUTA — revisar antes de publicar.
 * Dados do Fornecedor e suboperadores: src/features/legal/legal-info.ts
 */
export default function PrivacidadePage() {
  const provider = getLegalProvider();

  return (
    <LegalDocument title="Política de Privacidade do LexFlow">
      <LegalSection title="1. Sobre esta política">
        <p>
          Esta Política explica como{" "}
          <strong><Fill value={provider.name} /></strong>, CPF nº{" "}
          <Fill value={provider.cpf} />, fornecedor do LexFlow
          (&quot;Fornecedor&quot;), trata os dados pessoais das pessoas que
          usam o sistema: proprietários de escritórios e membros de suas
          equipes.
        </p>

        <p>
          Os dados que os escritórios cadastram sobre os próprios clientes
          (por exemplo, CPF, documentos e credenciais Gov.br) são de
          responsabilidade de cada escritório, que é o controlador desses
          dados. Para eles, o Fornecedor atua como operador, conforme o{" "}
          <Link href="/termos#anexo-tratamento" className="text-primary underline">
            Anexo I dos Termos de Uso
          </Link>. Pedidos sobre esses dados devem ser feitos ao escritório
          responsável.
        </p>
      </LegalSection>

      <LegalSection title="2. Dados que tratamos">
        <LegalList>
          <li>
            <strong>Cadastro e conta:</strong> nome, e-mail, nome do
            escritório, CPF ou CNPJ informado ao cadastrar o escritório, função
            na equipe e data de aceite destes documentos. Se informados:
            WhatsApp, cidade, UF e número da OAB. A senha é guardada pelo
            provedor de autenticação em formato protegido; o Fornecedor não tem
            acesso a ela.
          </li>
          <li>
            <strong>Controle de cadastro e do teste gratuito:</strong> código
            gerado com chave secreta a partir do CPF ou da parte do CNPJ comum
            à matriz e às filiais, usado para impedir que o mesmo titular abra
            mais de um escritório pelo cadastro público.
          </li>
          <li>
            <strong>Lista de espera:</strong> nome e e-mail de quem pede, na
            página inicial, para receber um aviso quando o cadastro abrir.
          </li>
          <li>
            <strong>Uso e segurança:</strong> registros de acesso (como data,
            hora e endereço IP, mantidos pelo provedor de autenticação),
            registros de quem visualizou ou copiou senhas Gov.br e histórico
            de ações no sistema. No cadastro, no login, na recuperação de
            senha e na lista de espera, a verificação contra robôs (Cloudflare Turnstile) analisa o
            endereço IP e dados técnicos do navegador apenas para distinguir
            pessoas de programas automatizados.
          </li>
          <li>
            <strong>Integração com o Google Agenda (opcional):</strong> e-mail
            da conta Google conectada e chave de acesso cifrada, usadas apenas
            para sincronizar os compromissos criados no LexFlow. Detalhes na
            seção 5.
          </li>
          <li>
            <strong>Cobrança:</strong> dados de faturamento informados pelo
            escritório na área de assinatura (nome ou razão social, CPF/CNPJ,
            contato e endereço) e a situação das faturas consultada no Asaas
            (vencimentos, valores, forma de pagamento e, no cartão, apenas a
            bandeira e os 4 últimos dígitos).
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="3. Para que usamos e com qual base legal">
        <LegalList>
          <li>
            Criar e manter as contas, permitir o login e prestar o serviço
            contratado: execução de contrato (art. 7º, V, da LGPD).
          </li>
          <li>
            Avisar por e-mail, uma única vez, quem entrou na lista de espera:
            consentimento (art. 7º, I), que pode ser retirado a qualquer
            momento pelo contato desta política.
          </li>
          <li>
            Proteger as contas, investigar acessos indevidos e prevenir
            fraudes: legítimo interesse (art. 7º, IX) e cumprimento de
            obrigação legal (art. 7º, II), quando aplicável.
          </li>
          <li>
            Impedir a repetição do período de teste gratuito e o uso indevido
            do cadastro: legítimo interesse (art. 7º, IX).
          </li>
          <li>
            Enviar e-mails do serviço, como confirmação de cadastro,
            redefinição de senha e avisos antes da exclusão de dados: execução
            de contrato.
          </li>
          <li>
            Cobrar pelo serviço e emitir documentos fiscais: execução de
            contrato e cumprimento de obrigação legal.
          </li>
        </LegalList>

        <p>
          O LexFlow não vende dados, não exibe publicidade e não usa os dados
          para criar perfis de marketing.
        </p>
      </LegalSection>

      <LegalSection title="4. Com quem compartilhamos">
        <p>
          Apenas com os provedores necessários para o funcionamento do serviço
          e, quando exigido, com autoridades competentes:
        </p>

        <LegalList>
          {SUBPROCESSORS.map((item) => (
            <li key={item.name}>
              <strong><Fill value={item.name} />:</strong> {item.purpose}{" "}
              <Fill value={item.location} />
            </li>
          ))}
        </LegalList>
      </LegalSection>

      <LegalSection
        id="google"
        title="5. Dados do Google Agenda"
      >
        <p>
          A integração com o Google Agenda é opcional. Ela só é ativada quando
          a própria pessoa conecta a sua conta Google em Configurações &gt;
          Integrações, e serve para que os compromissos do escritório
          apareçam no Google Agenda dela, para que as alterações feitas nesses
          mesmos compromissos voltem ao LexFlow e para mostrar a ela, e só a
          ela, os eventos da própria agenda dentro do LexFlow.
        </p>

        <p>
          <strong>Dados do Google que o LexFlow acessa:</strong>
        </p>

        <LegalList>
          <li>
            o endereço de e-mail da conta Google conectada (permissões
            &quot;openid&quot; e &quot;email&quot;), para identificar a conexão;
          </li>
          <li>
            os eventos da agenda principal (permissão
            &quot;calendar.events&quot;): título, descrição, local, datas,
            horários, situação, cor e link. O LexFlow cria, altera e exclui os
            eventos dos compromissos do escritório e lê a lista de eventos da
            agenda para encontrar mudanças nesses mesmos eventos. Nos eventos
            criados pelo LexFlow, alterações de título, descrição, local e
            horário feitas no Google são gravadas no compromisso
            correspondente.
          </li>
        </LegalList>

        <p>
          O LexFlow não cria dados agregados nem anonimizados a partir dos
          dados do Google.
        </p>

        <p>
          <strong>Eventos criados diretamente no Google:</strong> aparecem na
          agenda do LexFlow apenas para a própria pessoa conectada. São lidos
          do Google no momento em que a agenda é aberta e não são gravados no
          LexFlow nem mostrados à equipe. Só passam a fazer parte do LexFlow os
          eventos que a própria pessoa escolher importar, um a um: esses viram
          compromissos do escritório, visíveis à equipe, e continuam
          sincronizados com o evento original.
        </p>

        <p>
          <strong>Como esses dados são usados:</strong> apenas para oferecer a
          sincronização a quem a ativou. O LexFlow não vende os dados do
          Google, não os usa para publicidade, não os compartilha com
          terceiros além dos provedores de infraestrutura listados na seção 4,
          necessários para operar o serviço, e não os usa para criar, treinar
          ou aprimorar modelos de inteligência artificial ou de aprendizado de
          máquina. Ninguém lê esses dados, salvo com autorização expressa da
          pessoa, quando necessário para segurança ou investigação de abuso,
          ou para cumprir a lei.
        </p>

        <p>
          <strong>O que vai para o Google:</strong> título, descrição, local e
          horário dos compromissos do escritório, enviados à agenda da pessoa
          que conectou a conta.
        </p>

        <p>
          <strong>Proteção:</strong> a comunicação com o Google e com o
          LexFlow usa HTTPS, a chave de acesso fornecida pelo Google é guardada
          cifrada (AES-256-GCM) e o acesso aos dados é limitado por conta, por
          função e por escritório. As demais medidas estão na seção 9.
        </p>

        <p>
          <strong>Tempo de guarda e exclusão:</strong> a chave de acesso e o
          e-mail da conta Google ficam guardados até a pessoa desconectar a
          integração. Ao desconectar, o LexFlow pede ao Google a revogação da
          autorização e apaga a chave e o e-mail. Os códigos que ligam os
          compromissos aos eventos do Google permanecem, para não duplicar
          eventos em uma nova conexão, até a exclusão do compromisso ou dos
          dados do escritório (seção 8). Para pedir a exclusão antes, escreva
          para{" "}
          <a
            href={`mailto:${LEGAL_CONTACT_EMAIL}`}
            className="text-primary underline"
          >
            {LEGAL_CONTACT_EMAIL}
          </a>
          . A permissão também pode ser removida a qualquer momento em{" "}
          <a
            href="https://myaccount.google.com/permissions"
            className="text-primary underline"
          >
            myaccount.google.com/permissions
          </a>
          . Os compromissos continuam no LexFlow, porque pertencem ao
          escritório.
        </p>

        <p>
          <strong>Uso Limitado:</strong> o uso e a transferência, pelo
          LexFlow, de informações recebidas das APIs do Google para qualquer
          outro aplicativo seguem a{" "}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            className="text-primary underline"
          >
            Política de Dados do Usuário dos Serviços de API do Google
          </a>
          , incluindo os requisitos de Uso Limitado.
        </p>

        <p lang="en">
          <em>
            LexFlow&apos;s use and transfer to any other app of information
            received from Google APIs will adhere to the{" "}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              className="text-primary underline"
            >
              Google API Services User Data Policy
            </a>
            , including the Limited Use requirements.
          </em>
        </p>
      </LegalSection>

      <LegalSection title="6. Transferência internacional">
        <p>
          O banco de dados e a execução do sistema ficam em São Paulo. As
          mensagens enviadas ao e-mail de contato ficam armazenadas nos EUA.
          Como os provedores são empresas estrangeiras, pode haver acesso ou
          processamento no exterior, com base nas garantias contratuais
          oferecidas por eles (art. 33 da LGPD).
        </p>
      </LegalSection>

      <LegalSection title="7. Cookies">
        <p>
          O LexFlow usa apenas cookies necessários para manter a sessão de
          login e a segurança do acesso. Não usamos cookies de publicidade nem
          ferramentas de rastreamento de terceiros.
        </p>
      </LegalSection>

      <LegalSection title="8. Por quanto tempo guardamos">
        <LegalList>
          <li>Dados da conta: enquanto a conta existir.</li>
          <li>
            Cadastros não confirmados: apagados automaticamente cerca de 7 dias
            depois da solicitação.
          </li>
          <li>
            Lista de espera: até 90 dias depois do aviso de abertura ou até um
            ano depois da inscrição, o que vier primeiro, ou antes, a pedido.
          </li>
          <li>
            Escritórios em teste que não contrataram assinatura: dados, arquivos
            e contas ligadas somente a eles são excluídos 90 dias após o fim do
            teste, com aviso por e-mail ao proprietário cerca de 30 e 7 dias
            antes, e as cópias de segurança seguem o ciclo de renovação delas.
          </li>
          <li>
            Código de controle do cadastro: mantido mesmo após o encerramento
            da conta, enquanto for necessário para impedir a repetição do teste
            gratuito.
          </li>
          <li>
            Escritórios cuja assinatura terminou: dados, arquivos e contas
            ligadas somente a eles são excluídos 90 dias após o fim do último
            período pago (ou da devolução, em caso de desistência), conforme a
            cláusula 10 dos Termos de Uso, com aviso por e-mail ao
            proprietário cerca de 30 e 7 dias antes.
          </li>
          <li>
            Chave de acesso e e-mail da conta do Google Agenda: até a pessoa
            desconectar a integração, quando são apagados e a revogação da
            autorização é pedida ao Google (detalhes na seção 5).
          </li>
          <li>
            Registros de segurança e de acesso: pelo tempo necessário para
            proteger o serviço ou cumprir obrigações legais.
          </li>
          <li>
            Dados de cobrança: pelo prazo exigido pela legislação fiscal.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="9. Segurança">
        <p>
          Adotamos medidas como comunicação protegida por HTTPS, criptografia
          de credenciais sensíveis, controle de acesso por funções, separação
          dos dados de cada escritório, armazenamento privado de documentos e
          registro de acessos a informações críticas. Nenhum sistema é
          totalmente imune a falhas; em caso de incidente relevante, os
          afetados e a ANPD serão comunicados na forma da lei.
        </p>
      </LegalSection>

      <LegalSection title="10. Seus direitos">
        <p>
          Você pode solicitar, a qualquer momento: confirmação da existência
          de tratamento; acesso aos dados; correção de dados incompletos ou
          desatualizados; anonimização, bloqueio ou eliminação de dados
          desnecessários; portabilidade; informação sobre compartilhamentos;
          e revisão de decisões automatizadas, quando houver (art. 18 da LGPD).
          Também pode apresentar reclamação à Autoridade Nacional de Proteção
          de Dados (ANPD).
        </p>

        <p>
          Os pedidos podem ser feitos pelo e-mail{" "}
          <Fill value={provider.email} /> e serão respondidos em até 15
          (quinze) dias.
        </p>
      </LegalSection>

      <LegalSection title="11. Encarregado e contato">
        <p>
          O contato para assuntos de privacidade e proteção de dados é o
          próprio Fornecedor, pelo e-mail <Fill value={provider.email} />,
          ou pelo endereço <Fill value={provider.address} />.
        </p>
      </LegalSection>

      <LegalSection title="12. Alterações">
        <p>
          Esta Política pode ser atualizada. A versão e a data em vigor ficam
          no topo da página, e mudanças relevantes serão comunicadas por
          e-mail ou dentro do sistema.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
