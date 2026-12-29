<?php
declare(strict_types=1);

namespace App\Core;

final class Validator
{
    private array $data;
    private array $rules;
    private array $labels;
    /** @var array<string, string> */
    private array $errors = [];

    public function __construct(array $data, array $rules, array $labels = [])
    {
        $this->data = $data;
        $this->rules = $rules;
        $this->labels = $labels;
    }

    public static function make(array $data, array $rules, array $labels = []): self
    {
        return new self($data, $rules, $labels);
    }

    public function fails(): bool
    {
        $this->run();
        return $this->errors !== [];
    }

    public function passes(): bool
    {
        return !$this->fails();
    }

    /** @return array<string, string> field => first message */
    public function errors(): array
    {
        $this->run();
        return $this->errors;
    }

    public function firstError(): string
    {
        return $this->errors() ? reset($this->errors) : '';
    }

    /** Validated data (trimmed strings), only for keys that had rules. */
    public function valid(): array
    {
        $this->run();
        $out = [];
        foreach (array_keys($this->rules) as $k) {
            if (array_key_exists($k, $this->data)) {
                $out[$k] = is_string($this->data[$k]) ? trim($this->data[$k]) : $this->data[$k];
            }
        }
        return $out;
    }

    private function run(): void
    {
        if ($this->errors !== []) {
            return;
        }
        foreach ($this->rules as $field => $ruleSet) {
            $value = $this->data[$field] ?? null;
            $label = $this->labels[$field] ?? $field;
            $rules = is_string($ruleSet) ? explode('|', $ruleSet) : $ruleSet;
            $required = in_array('required', $rules, true);
            $empty = $value === null || $value === '' || (is_array($value) && $value === []);
            if ($empty) {
                if ($required) {
                    $this->errors[$field] = '«' . $label . '» الزامی است.';
                }
                continue;
            }
            foreach ($rules as $rule) {
                if ($rule === 'required' || $rule === 'nullable') {
                    continue;
                }
                [$name, $arg] = array_pad(explode(':', $rule, 2), 2, null);
                $ok = true;
                switch ($name) {
                    case 'email':
                        $ok = filter_var($value, FILTER_VALIDATE_EMAIL) !== false;
                        break;
                    case 'url':
                        $ok = Sanitize::safeUrl($value) && preg_match('#^https?://#i', (string) $value) === 1;
                        break;
                    case 'numeric':
                        $ok = is_numeric($value);
                        break;
                    case 'int':
                        $ok = filter_var($value, FILTER_VALIDATE_INT) !== false;
                        break;
                    case 'min':
                        $ok = mb_strlen((string) $value) >= (int) $arg;
                        break;
                    case 'max':
                        $ok = mb_strlen((string) $value) <= (int) $arg;
                        break;
                    case 'in':
                        $ok = in_array((string) $value, explode(',', (string) $arg), true);
                        break;
                    case 'slug':
                        $ok = preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', (string) $value) === 1;
                        break;
                    case 'regex':
                        $ok = preg_match('/^(' . $arg . ')$/u', (string) $value) === 1;
                        break;
                    case 'array':
                        $ok = is_array($value) && $value !== [];
                        break;
                    case 'bool':
                        $ok = in_array($value, [0, 1, '0', '1', true, false], true);
                        break;
                    case 'date':
                        $ok = strtotime((string) $value) !== false;
                        break;
                    default:
                        $ok = true;
                }
                if (!$ok) {
                    $messages = [
                        'email' => '«%s» یک ایمیل معتبر نیست.', 'url' => '«%s» یک نشانی معتبر نیست.', 'numeric' => '«%s» باید عدد باشد.',
                        'int' => '«%s» باید عدد صحیح باشد.', 'min' => '«%s» باید حداقل ' . fa_num((int) $arg) . ' کاراکتر باشد.',
                        'max' => '«%s» حداکثر ' . fa_num((int) $arg) . ' کاراکتر است.', 'in' => 'مقدار «%s» مجاز نیست.',
                        'slug' => '«%s» فقط می‌تواند شامل حروف کوچک انگلیسی، عدد و خط تیره باشد.', 'regex' => 'قالب «%s» معتبر نیست.',
                        'array' => '«%s» الزامی است.', 'date' => '«%s» یک تاریخ معتبر نیست.',
                    ];
                    $this->errors[$field] = isset($messages[$name]) ? sprintf($messages[$name], $label) : '«' . $label . '» معتبر نیست.';
                    break;
                }
            }
        }
    }
}
