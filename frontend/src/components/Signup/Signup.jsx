import FormField from "../FormField/FormField";
import useFormValidation from "../../hooks/useFormValidation";
import { validateSignup } from "../../utils/validation";
import { NAME_LENGTH, PASSWORD_LENGTH } from "../../utils/config";

// The signup form, shown in a popup. After the account is created, App also signs the user in.
function Signup({ onSubmit, onSwitchToSignin, isSubmitting, serverError }) {
  const {
    values, errors, isValid, handleChange, handleBlur,
  } = useFormValidation({ name: "", email: "", password: "" }, validateSignup);

  function handleSubmit(evt) {
    evt.preventDefault();
    onSubmit({ name: values.name.trim(), email: values.email.trim(), password: values.password });
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <FormField
        label="Nome"
        name="name"
        type="text"
        autoComplete="name"
        maxLength={NAME_LENGTH.max}
        value={values.name}
        error={errors.name}
        onChange={handleChange}
        onBlur={handleBlur}
      />
      <FormField
        label="E-mail"
        name="email"
        type="email"
        autoComplete="email"
        value={values.email}
        error={errors.email}
        onChange={handleChange}
        onBlur={handleBlur}
      />
      <FormField
        label={`Senha (mínimo de ${PASSWORD_LENGTH.min} caracteres)`}
        name="password"
        type="password"
        autoComplete="new-password"
        maxLength={PASSWORD_LENGTH.max}
        value={values.password}
        error={errors.password}
        onChange={handleChange}
        onBlur={handleBlur}
      />
      {serverError && <p className="form__server-error" role="alert">{serverError}</p>}
      <button className="form__submit" type="submit" disabled={!isValid || isSubmitting}>
        {isSubmitting ? "Criando conta..." : "Criar conta"}
      </button>
      <p className="form__switch">
        Já tem conta?{" "}
        <button className="form__switch-button" type="button" onClick={onSwitchToSignin}>Entre</button>
      </p>
    </form>
  );
}

export default Signup;
