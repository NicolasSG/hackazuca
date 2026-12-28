import FormField from "../FormField/FormField";
import useFormValidation from "../../hooks/useFormValidation";
import { validateSignin } from "../../utils/validation";

// The signin form, shown in a popup. App sends the request and passes back its error, if any.
function Signin({ onSubmit, onSwitchToSignup, isSubmitting, serverError }) {
  const {
    values, errors, isValid, handleChange, handleBlur,
  } = useFormValidation({ email: "", password: "" }, validateSignin);

  function handleSubmit(evt) {
    evt.preventDefault();
    onSubmit({ email: values.email.trim(), password: values.password });
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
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
        label="Senha"
        name="password"
        type="password"
        autoComplete="current-password"
        value={values.password}
        error={errors.password}
        onChange={handleChange}
        onBlur={handleBlur}
      />
      {serverError && <p className="form__server-error" role="alert">{serverError}</p>}
      <button className="form__submit" type="submit" disabled={!isValid || isSubmitting}>
        {isSubmitting ? "Entrando..." : "Entrar"}
      </button>
      <p className="form__switch">
        Ainda não tem conta?{" "}
        <button className="form__switch-button" type="button" onClick={onSwitchToSignup}>Cadastre-se</button>
      </p>
    </form>
  );
}

export default Signin;
