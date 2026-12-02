import os
import openai


def generate_prompt(prompt):
# Set up your OpenAI API key
    openai.api_key = os.environ.get('OPENAI_API_KEY')  # was hardcoded; key revoked

    
    # Generate response
    response = openai.chat.completions.create(
        model='gpt-3.5-turbo',
        messages=[{'role':'user','content':prompt}],
        max_tokens=400,
        temperature=0.7,
    )

    # Extract the generated text from the response
    generated_text = response.choices[0].message.content.strip()

    # Print the generated text
    
    return generated_text

