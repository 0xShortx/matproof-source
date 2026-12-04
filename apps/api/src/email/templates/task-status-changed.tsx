import * as React from 'react';
import {
  Body,
  Button,
  Container,
  Font,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Tailwind,
  Text,
} from '@react-email/components';
import { Footer } from '../components/footer';
import { Logo } from '../components/logo';
import { getUnsubscribeUrl, getEmailTranslations, type SupportedLocale } from '@matproof/email';

interface Props {
  toName: string;
  toEmail: string;
  taskTitle: string;
  oldStatus: string;
  newStatus: string;
  changedByName: string;
  organizationName: string;
  taskUrl: string;
  locale?: SupportedLocale;
}

export const TaskStatusChangedEmail = ({
  toName,
  toEmail,
  taskTitle,
  oldStatus,
  newStatus,
  changedByName,
  organizationName,
  taskUrl,
  locale = 'en',
}: Props) => {
  const t = getEmailTranslations(locale).taskStatusChanged;
  const unsubscribeUrl = getUnsubscribeUrl(toEmail);
  const oldStatusText = oldStatus.charAt(0).toUpperCase() + oldStatus.slice(1);
  const newStatusText = newStatus.charAt(0).toUpperCase() + newStatus.slice(1);

  return (
    <Html>
      <Tailwind>
        <head>
          <Font
            fontFamily="Geist"
            fallbackFontFamily="Helvetica"
            fontWeight={400}
            fontStyle="normal"
          />
          <Font
            fontFamily="Geist"
            fallbackFontFamily="Helvetica"
            fontWeight={500}
            fontStyle="normal"
          />
        </head>
        <Preview>
          {`Task "${taskTitle}" status changed from ${oldStatusText} to ${newStatusText}`}
        </Preview>

        <Body className="mx-auto my-auto bg-[#fff] font-sans">
          <Container
            className="mx-auto my-[40px] max-w-[600px] border-transparent p-[20px] md:border-[#E8E7E1]"
            style={{ borderStyle: 'solid', borderWidth: 1 }}
          >
            <Logo />
            <Heading className="mx-0 my-[30px] p-0 text-center text-[24px] font-normal text-[#121212]">
              {t.heading}
            </Heading>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              {t.greeting(toName)}
            </Text>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              {t.message(changedByName, taskTitle, oldStatusText, newStatusText, organizationName)}
            </Text>

            <Section className="mt-[32px] mb-[32px] text-center">
              <Button
                className="rounded-[3px] bg-[#121212] px-[20px] py-[12px] text-center text-[14px] font-semibold text-white no-underline"
                href={taskUrl}
              >
                {t.button}
              </Button>
            </Section>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              {t.urlPrompt}{' '}
              <a href={taskUrl} className="text-[#121212] underline">
                {taskUrl}
              </a>
            </Text>

            <Section className="mt-[30px] mb-[20px]">
              <Text className="text-[12px] leading-[20px] text-[#666666]">
                {t.unsubscribe}{' '}
                <Link href={unsubscribeUrl} className="text-[#121212] underline">
                  {t.managePreferences}
                </Link>
                .
              </Text>
            </Section>

            <br />

            <Footer />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

export default TaskStatusChangedEmail;
