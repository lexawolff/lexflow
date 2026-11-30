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
  SUBPROCESSORS,
} from "@/features/legal/legal-info";

export const metadata: Metadata = {
  title: "Termos de Uso",
};

/*
 * MINUTA — revisar antes de publicar.
 * Dados da fornecedora e suboperadores: src/features/legal/legal-info.ts
 */
export default function TermosPage() {
  const provider = getLegalProvider();

  return (
    <LegalDocument title="Termos de Uso do LexFlow">
      <LegalSection title="1. Partes">
        <p>
          Estes Termos regulam o uso do LexFlow, sistema de gestão para
          escritórios de advocacia fornecido por{" "}
          <strong><Fill value={provider.name} /></strong>, CPF nº <Fill value={provider.cpf} />, com endereço em{" "}
          <Fill value={provider.address} /> e contato pelo e-mail{" "}
          <Fill value={provider.email} /> (&quot;Fornecedor&quot;).
        </p>

        <p>
          &quot;Cliente&quot; é o escritório de advocacia ou advogado(a) que
          contrata o LexFlow, representado pela pessoa que realiza o cadastro
          e se torna proprietária da conta do escritório, a qual declara ter
          poderes para aceitar estes Termos em nome do Cliente.
          &quot;Usuários&quot; são as pessoas que o Cliente cadastra ou convida
          para usar o sistema.
        </p>
      </LegalSection>

      <LegalSection title="2. Objeto">
        <p>
          O Fornecedor concede ao Cliente, enquanto estes Termos estiverem
          vigentes, licença de uso não exclusiva e intransferível do LexFlow,
          acessado pela internet, para organizar clientes, processos, agenda,
          documentos, tarefas, financeiro e equipe do escritório.
        </p>

        <p>
          O LexFlow é uma ferramenta de gestão. O Fornecedor não presta
          serviços jurídicos nem consultoria, e nenhuma funcionalidade
          substitui o julgamento profissional do advogado.
        </p>
      </LegalSection>

      <LegalSection title="3. Cadastro, contas e equipe">
        <LegalList>
          <li>
            O Cliente deve informar dados verdadeiros e mantê-los atualizados.
          </li>
          <li>
            A pessoa proprietária administra a equipe: convida Usuários, define
            suas funções e permissões e remove acessos quando necessário.
          </li>
          <li>
            Login e senha são pessoais e intransferíveis. O Cliente responde
            pelos atos praticados pelos seus Usuários e deve avisar o
            Fornecedor imediatamente se suspeitar de uso indevido.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="4. Uso permitido">
        <p>É proibido:</p>
        <LegalList>
          <li>usar o LexFlow para fins ilícitos ou contrários à ética profissional;</li>
          <li>inserir dados pessoais sem base legal adequada;</li>
          <li>tentar acessar dados de outros escritórios ou burlar controles de acesso e segurança;</li>
          <li>copiar, modificar, fazer engenharia reversa, revender ou sublicenciar o sistema;</li>
          <li>sobrecarregar intencionalmente o serviço ou usar meios automatizados não autorizados.</li>
        </LegalList>
      </LegalSection>

      <LegalSection title="5. Dados inseridos pelo Cliente">
        <p>
          Os dados que o Cliente insere no LexFlow, inclusive dados de seus
          próprios clientes, pertencem ao Cliente. Em relação a eles, o Cliente
          é o <strong>controlador</strong> e o Fornecedor atua como{" "}
          <strong>operador</strong>, nos termos da Lei nº 13.709/2018 (LGPD) e
          do <a href="#anexo-tratamento" className="text-primary underline">Anexo I</a>.
        </p>

        <p>
          O Cliente declara possuir base legal para tratar esses dados,
          inclusive os dados pessoais sensíveis, como documentos e informações
          de saúde usados em processos previdenciários, e se compromete a
          informar seus clientes sobre o tratamento, na forma da lei.
        </p>
      </LegalSection>

      <LegalSection title="6. Credenciais Gov.br de terceiros">
        <p>
          O LexFlow permite guardar o login e a senha Gov.br de clientes do
          escritório. Essas senhas são armazenadas criptografadas, só podem ser
          vistas ou copiadas por funções autorizadas e cada acesso é registrado.
        </p>

        <p>
          O Cliente é o único responsável por obter a autorização expressa de
          cada titular para guardar e usar sua credencial, por usá-la apenas no
          interesse do titular e dentro dos limites do mandato, e por orientar
          a troca da senha quando o atendimento terminar.
        </p>
      </LegalSection>

      <LegalSection title="7. Ferramenta de apoio">
        <p>
          Agenda, lembretes, fila de trabalho, cálculos de honorários,
          parcelas e valores de RPV/precatório são recursos de apoio. A
          conferência de prazos processuais, valores e informações cadastradas
          é responsabilidade do Cliente e de seus advogados.
        </p>

        <p>
          A integração com o Google Agenda é opcional. Ela envia ao Google os
          compromissos do escritório e mostra ao próprio Usuário, apenas para
          ele, os eventos da sua conta Google na agenda do LexFlow, sem
          gravá-los. Um evento do Google só passa a fazer parte do escritório
          quando o próprio Usuário escolhe importá-lo.
        </p>
      </LegalSection>

      <LegalSection title="8. Disponibilidade e suporte">
        <p>
          O Fornecedor empregará esforços razoáveis para manter o LexFlow
          disponível e seguro, mas não garante funcionamento ininterrupto ou
          livre de erros. Poderão ocorrer interrupções para manutenção,
          atualizações ou por falhas de terceiros, como provedores de internet
          e de infraestrutura. O suporte é prestado pelo e-mail{" "}
          <Fill value={provider.email} />.
        </p>
      </LegalSection>

      <LegalSection title="9. Período de teste, planos e pagamento">
        <LegalList>
          <li>
            O período de teste gratuito é de 10 (dez) dias, contados da
            confirmação do cadastro. Ao terminar, o escritório fica disponível
            apenas para consulta até a contratação de uma assinatura.
          </li>
          <li>
            Se nenhuma assinatura for contratada em até 90 (noventa) dias após
            o fim do teste, os dados e arquivos do escritório e as contas de
            usuário ligadas somente a ele serão excluídos definitivamente,
            inclusive das cópias de segurança conforme o ciclo de renovação
            delas. A data da exclusão é informada no sistema durante esse
            prazo e por e-mail ao proprietário do escritório, cerca de 30 e
            de 7 dias antes; a exclusão só ocorre ao menos 7 dias depois do
            último aviso.
          </li>
          <li>
            Cada CPF ou CNPJ, considerados em conjunto a matriz e as filiais,
            pode abrir um único escritório pelo cadastro público e usar o
            período de teste gratuito uma única vez.
          </li>
          <li>
            <strong>Plano:</strong> a assinatura é contratada por escritório e
            permite até 5 (cinco) Usuários, contando a pessoa proprietária. O
            preço é de R$ 59,00 (cinquenta e nove reais) por mês, no plano
            mensal, ou de R$ 590,00 (quinhentos e noventa reais) por ano, no
            plano anual, salvo condição diferente informada no momento da
            contratação.
          </li>
          <li>
            <strong>Pagamento:</strong> por Pix, boleto bancário ou cartão de
            crédito, com cobranças processadas pelo Asaas Gestão Financeira
            Instituição de Pagamento S.A. Os dados do cartão são informados
            diretamente na página do Asaas e não ficam com o Fornecedor.
          </li>
          <li>
            <strong>Início e renovação:</strong> a assinatura começa na
            confirmação do primeiro pagamento e se renova automaticamente ao
            fim de cada período, no mesmo plano, até ser cancelada. No cartão
            de crédito, a renovação é cobrada automaticamente; no Pix e no
            boleto, a fatura de cada período fica disponível na área de
            assinatura do sistema. Se o Cliente voltar a assinar antes do fim
            de um período já pago, a primeira cobrança da nova assinatura
            vence quando esse período termina.
          </li>
          <li>
            <strong>Atraso:</strong> se uma fatura não for paga até o
            vencimento, o Cliente mantém o acesso completo por 7 (sete) dias de
            tolerância, com aviso no sistema. Depois disso, o escritório fica
            disponível apenas para consulta até o pagamento. Com 30 (trinta)
            dias de atraso, a assinatura é encerrada automaticamente e
            aplicam-se as regras de término da cláusula 10.
          </li>
          <li>
            <strong>Reajuste:</strong> os preços poderão ser reajustados, com
            aviso de pelo menos 30 (trinta) dias. O novo valor vale a partir da
            renovação seguinte ao aviso, sem alterar o período já pago.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="10. Cancelamento, desistência e dados após o término">
        <LegalList>
          <li>
            O Cliente pode cancelar a assinatura a qualquer momento, pela área
            de assinatura do sistema, sem multa. As cobranças seguintes deixam
            de ser geradas e o acesso completo continua até o fim do período
            já pago.
          </li>
          <li>
            <strong>Desistência:</strong> o Cliente pode desistir da
            contratação em até 7 (sete) dias contados do primeiro pagamento de
            uma assinatura, pelo e-mail <Fill value={provider.email} />, e
            receber de volta o valor integral pago, pelo mesmo meio de
            pagamento sempre que possível. Nesse caso, a assinatura e o acesso
            completo terminam na data da devolução.
          </li>
          <li>
            Fora da hipótese de desistência, não há devolução proporcional de
            valores já pagos, inclusive no plano anual.
          </li>
          <li>
            Quando a assinatura termina, por cancelamento, desistência ou
            atraso, o escritório fica disponível apenas para consulta por 90
            (noventa) dias, contados do fim do último período pago ou, na
            desistência, da data da devolução. Nesse prazo, o Cliente pode
            assinar novamente e manter os dados, ou solicitar pelo e-mail{" "}
            <Fill value={provider.email} /> a exportação deles, que será
            entregue em formato eletrônico de uso comum (por exemplo,
            planilhas e os arquivos de documentos).
          </li>
          <li>
            A pessoa proprietária é avisada por e-mail cerca de 30 e de 7 dias
            antes da exclusão, que só ocorre ao menos 7 dias depois do último
            aviso. Terminado o prazo, os dados e arquivos do escritório e as
            contas de usuário ligadas somente a ele são excluídos
            definitivamente, inclusive das cópias de segurança conforme o
            ciclo de renovação delas, salvo quando a lei exigir a guarda.
          </li>
          <li>
            Se a contratação terminar por outro motivo, aplicam-se o mesmo
            prazo e a mesma forma de exclusão, contados do término.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="11. Propriedade intelectual">
        <p>
          O LexFlow, sua marca, código e conteúdo são de titularidade do
          Fornecedor. Estes Termos não transferem ao Cliente nenhum direito
          sobre o software além da licença de uso prevista na cláusula 2.
        </p>
      </LegalSection>

      <LegalSection title="12. Limitação de responsabilidade">
        <p>
          Na extensão permitida pela lei, o Fornecedor não responde por danos
          indiretos ou lucros cessantes, por perda de prazo ou prejuízo
          decorrente da falta de conferência das informações pelo Cliente, por
          falhas de serviços de terceiros fora de seu controle, nem por uso
          indevido de credenciais pelo Cliente ou por seus Usuários. A
          responsabilidade total do Fornecedor fica limitada ao valor pago
          pelo Cliente nos 12 (doze) meses anteriores ao fato.
        </p>
      </LegalSection>

      <LegalSection title="13. Alterações destes Termos">
        <p>
          O Fornecedor poderá atualizar estes Termos, informando o Cliente com
          pelo menos 15 (quinze) dias de antecedência por e-mail ou dentro do
          sistema. Mudanças relevantes poderão exigir novo aceite. A versão e a
          data em vigor constam no topo desta página.
        </p>
      </LegalSection>

      <LegalSection title="14. Comunicações, lei e foro">
        <p>
          As comunicações serão feitas pelo e-mail da pessoa proprietária da
          conta e pelo e-mail <Fill value={provider.email} />. Estes Termos são
          regidos pela lei brasileira. Fica eleito o foro da comarca de{" "}
          <Fill value={provider.forum} /> para resolver eventuais controvérsias.
        </p>

        <p>
          O tratamento de dados das pessoas que usam o sistema está descrito na{" "}
          <Link href="/privacidade" className="text-primary underline">
            Política de Privacidade
          </Link>.
        </p>
      </LegalSection>

      <div className="border-t pt-8">
        <LegalSection
          id="anexo-tratamento"
          title="Anexo I — Tratamento de dados pessoais pelo operador"
        >
          <p>
            Este Anexo integra os Termos e regula o tratamento, pelo
            Fornecedor (operador), dos dados pessoais que o Cliente
            (controlador) insere no LexFlow.
          </p>
        </LegalSection>
      </div>

      <LegalSection title="I.1 Instruções">
        <p>
          O Fornecedor tratará os dados apenas para prestar o serviço, conforme
          estes Termos e as instruções documentadas do Cliente, e não os usará
          para finalidades próprias.
        </p>
      </LegalSection>

      <LegalSection title="I.2 Dados e titulares">
        <LegalList>
          <li>
            <strong>Clientes do escritório:</strong> dados de identificação
            (nome, CPF, RG, data de nascimento, filiação, estado civil,
            profissão), contato, endereço, renda, PIS, dados de processos
            administrativos e judiciais, credenciais Gov.br, informações
            financeiras e documentos anexados, que podem conter dados
            sensíveis de saúde.
          </li>
          <li>
            <strong>Equipe do escritório:</strong> nome, e-mail, função e
            registros de uso do sistema.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="I.3 Segurança">
        <LegalList>
          <li>comunicação protegida por HTTPS;</li>
          <li>senhas Gov.br e chaves de integração com o Google cifradas com AES-256-GCM;</li>
          <li>controle de acesso por funções e permissões definidas pelo Cliente;</li>
          <li>separação dos dados de cada escritório e bloqueio de acesso direto ao banco de dados por interfaces públicas;</li>
          <li>registro de cada acesso às senhas Gov.br;</li>
          <li>documentos guardados em armazenamento privado, acessados por links temporários;</li>
          <li>servidores e banco de dados localizados em São Paulo;</li>
          <li>cópias de segurança mantidas pelo provedor de infraestrutura.</li>
        </LegalList>
      </LegalSection>

      <LegalSection title="I.4 Confidencialidade">
        <p>
          O Fornecedor mantém sigilo sobre os dados e só os acessa quando
          indispensável para suporte solicitado pelo Cliente, manutenção,
          correção de falhas, segurança ou cumprimento de obrigação legal.
        </p>
      </LegalSection>

      <LegalSection title="I.5 Suboperadores">
        <p>
          O Cliente autoriza o Fornecedor a utilizar os seguintes serviços de
          terceiros, que se obrigam a proteger os dados:
        </p>

        <LegalList>
          {SUBPROCESSORS.map((item) => (
            <li key={item.name}>
              <strong><Fill value={item.name} />:</strong> {item.purpose}{" "}
              <Fill value={item.location} />
            </li>
          ))}
        </LegalList>

        <p>
          Esses provedores são empresas estrangeiras. Ainda que os dados sejam
          armazenados no Brasil, pode haver acesso ou processamento no
          exterior, amparado nas garantias contratuais oferecidas por eles
          (art. 33 da LGPD). Mudanças nesta lista serão informadas com
          antecedência.
        </p>
      </LegalSection>

      <LegalSection title="I.6 Direitos dos titulares">
        <p>
          O Fornecedor auxiliará o Cliente a atender pedidos dos titulares.
          Pedidos recebidos diretamente pelo Fornecedor sobre dados de
          clientes de um escritório serão encaminhados ao respectivo Cliente.
        </p>
      </LegalSection>

      <LegalSection title="I.7 Incidentes de segurança">
        <p>
          O Fornecedor comunicará o Cliente, sem demora injustificada e em até
          2 (dois) dias úteis da ciência, qualquer incidente de segurança que
          possa afetar os dados, com as informações disponíveis, para que o
          Cliente cumpra seus deveres perante a ANPD e os titulares.
        </p>
      </LegalSection>

      <LegalSection title="I.8 Término">
        <p>
          Ao fim da contratação, os dados serão devolvidos e excluídos conforme
          a cláusula 10 dos Termos. O Fornecedor fornecerá, mediante
          solicitação razoável, as informações necessárias para demonstrar o
          cumprimento deste Anexo.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
